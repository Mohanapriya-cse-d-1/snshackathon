const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mysql = require('mysql2/promise');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database connection
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'globe_trotter',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';

// Authentication middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) return res.status(401).json({ error: 'Access token required' });
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Invalid token' });
        req.user = user;
        next();
    });
};

// Routes

// 1. User Authentication
app.post('/api/auth/register', async (req, res) => {
    try {
        const { name, email, password } = req.body;
        
        // Check if user exists
        const [existingUsers] = await pool.execute(
            'SELECT id FROM users WHERE email = ?',
            [email]
        );
        
        if (existingUsers.length > 0) {
            return res.status(400).json({ error: 'User already exists' });
        }
        
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        
        // Create user
        const [result] = await pool.execute(
            'INSERT INTO users (name, email, password, created_at) VALUES (?, ?, ?, NOW())',
            [name, email, hashedPassword]
        );
        
        // Generate token
        const token = jwt.sign(
            { id: result.insertId, email, name },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.status(201).json({
            message: 'User registered successfully',
            token,
            user: { id: result.insertId, name, email }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        // Find user
        const [users] = await pool.execute(
            'SELECT * FROM users WHERE email = ?',
            [email]
        );
        
        if (users.length === 0) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const user = users[0];
        
        // Verify password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        // Generate token
        const token = jwt.sign(
            { id: user.id, email: user.email, name: user.name },
            JWT_SECRET,
            { expiresIn: '24h' }
        );
        
        res.json({
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                profile_picture: user.profile_picture
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 2. Trip Management
app.post('/api/trips', authenticateToken, async (req, res) => {
    try {
        const { name, description, start_date, end_date, budget, cover_photo } = req.body;
        const userId = req.user.id;
        
        const [result] = await pool.execute(
            `INSERT INTO trips (user_id, name, description, start_date, end_date, budget, cover_photo, created_at) 
             VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
            [userId, name, description, start_date, end_date, budget, cover_photo]
        );
        
        res.status(201).json({
            message: 'Trip created successfully',
            tripId: result.insertId
        });
    } catch (error) {
        console.error('Create trip error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

app.get('/api/trips', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const [trips] = await pool.execute(
            `SELECT t.*, 
                    COUNT(DISTINCT s.id) as stop_count,
                    COUNT(DISTINCT a.id) as activity_count
             FROM trips t
             LEFT JOIN trip_stops s ON t.id = s.trip_id
             LEFT JOIN activities a ON s.id = a.stop_id
             WHERE t.user_id = ?
             GROUP BY t.id
             ORDER BY t.created_at DESC`,
            [userId]
        );
        
        res.json(trips);
    } catch (error) {
        console.error('Get trips error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 3. City Search
app.get('/api/cities', async (req, res) => {
    try {
        const { search, country, limit = 20 } = req.query;
        
        let query = `
            SELECT c.*, 
                   ct.name as country_name,
                   ct.currency,
                   AVG(ci.cost_index) as avg_cost_index
            FROM cities c
            JOIN countries ct ON c.country_code = ct.code
            LEFT JOIN city_info ci ON c.id = ci.city_id
            WHERE 1=1
        `;
        
        const params = [];
        
        if (search) {
            query += ' AND (c.name LIKE ? OR c.country_code LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }
        
        if (country) {
            query += ' AND ct.name = ?';
            params.push(country);
        }
        
        query += ' GROUP BY c.id LIMIT ?';
        params.push(parseInt(limit));
        
        const [cities] = await pool.execute(query, params);
        res.json(cities);
    } catch (error) {
        console.error('Get cities error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 4. Activities Search
app.get('/api/activities', async (req, res) => {
    try {
        const { city_id, type, min_price, max_price, duration } = req.query;
        
        let query = `
            SELECT a.*, c.name as city_name
            FROM activities a
            JOIN cities c ON a.city_id = c.id
            WHERE 1=1
        `;
        
        const params = [];
        
        if (city_id) {
            query += ' AND a.city_id = ?';
            params.push(city_id);
        }
        
        if (type) {
            query += ' AND a.type = ?';
            params.push(type);
        }
        
        if (min_price) {
            query += ' AND a.price >= ?';
            params.push(min_price);
        }
        
        if (max_price) {
            query += ' AND a.price <= ?';
            params.push(max_price);
        }
        
        if (duration) {
            query += ' AND a.duration <= ?';
            params.push(duration);
        }
        
        const [activities] = await pool.execute(query, params);
        res.json(activities);
    } catch (error) {
        console.error('Get activities error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 5. Itinerary Management
app.post('/api/trips/:tripId/stops', authenticateToken, async (req, res) => {
    try {
        const { tripId } = req.params;
        const { city_id, arrival_date, departure_date, accommodation_cost, transport_cost } = req.body;
        
        const [result] = await pool.execute(
            `INSERT INTO trip_stops (trip_id, city_id, arrival_date, departure_date, 
             accommodation_cost, transport_cost, order_index) 
             VALUES (?, ?, ?, ?, ?, ?, 
             (SELECT COALESCE(MAX(order_index), 0) + 1 FROM trip_stops WHERE trip_id = ?))`,
            [tripId, city_id, arrival_date, departure_date, accommodation_cost, transport_cost, tripId]
        );
        
        res.status(201).json({
            message: 'Stop added successfully',
            stopId: result.insertId
        });
    } catch (error) {
        console.error('Add stop error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 6. Budget Calculation
app.get('/api/trips/:tripId/budget', authenticateToken, async (req, res) => {
    try {
        const { tripId } = req.params;
        
        const [budgetData] = await pool.execute(
            `SELECT 
                SUM(ts.accommodation_cost) as total_accommodation,
                SUM(ts.transport_cost) as total_transport,
                SUM(a.price) as total_activities,
                COUNT(DISTINCT ts.id) as city_count,
                DATEDIFF(MAX(ts.departure_date), MIN(ts.arrival_date)) + 1 as total_days
             FROM trip_stops ts
             LEFT JOIN activities a ON ts.id = a.stop_id
             WHERE ts.trip_id = ?
             GROUP BY ts.trip_id`,
            [tripId]
        );
        
        const [trip] = await pool.execute(
            'SELECT budget FROM trips WHERE id = ?',
            [tripId]
        );
        
        const estimatedTotal = budgetData[0] ? 
            budgetData[0].total_accommodation + budgetData[0].total_transport + budgetData[0].total_activities : 
            0;
        
        res.json({
            ...budgetData[0],
            estimated_total: estimatedTotal,
            allocated_budget: trip[0]?.budget || 0,
            remaining_budget: trip[0]?.budget - estimatedTotal || 0
        });
    } catch (error) {
        console.error('Get budget error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 7. Shared Itinerary
app.get('/api/shared/trips/:shareId', async (req, res) => {
    try {
        const { shareId } = req.params;
        
        const [trip] = await pool.execute(
            `SELECT t.*, u.name as creator_name
             FROM trips t
             JOIN users u ON t.user_id = u.id
             WHERE t.share_id = ?`,
            [shareId]
        );
        
        if (trip.length === 0) {
            return res.status(404).json({ error: 'Trip not found' });
        }
        
        res.json(trip[0]);
    } catch (error) {
        console.error('Get shared trip error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 8. User Profile
app.put('/api/user/profile', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, email, bio, profile_picture } = req.body;
        
        await pool.execute(
            'UPDATE users SET name = ?, email = ?, bio = ?, profile_picture = ? WHERE id = ?',
            [name, email, bio, profile_picture, userId]
        );
        
        res.json({ message: 'Profile updated successfully' });
    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// 9. Admin Dashboard
app.get('/api/admin/stats', authenticateToken, async (req, res) => {
    try {
        // Check if user is admin
        const [user] = await pool.execute(
            'SELECT is_admin FROM users WHERE id = ?',
            [req.user.id]
        );
        
        if (!user[0]?.is_admin) {
            return res.status(403).json({ error: 'Admin access required' });
        }
        
        const [stats] = await pool.execute(`
            SELECT 
                (SELECT COUNT(*) FROM users) as total_users,
                (SELECT COUNT(*) FROM trips) as total_trips,
                (SELECT COUNT(*) FROM cities) as total_cities,
                (SELECT COUNT(*) FROM activities) as total_activities,
                (SELECT COUNT(*) FROM trips WHERE DATE(created_at) = CURDATE()) as trips_today,
                (SELECT name FROM cities WHERE id = (
                    SELECT city_id FROM trip_stops GROUP BY city_id ORDER BY COUNT(*) DESC LIMIT 1
                )) as top_city,
                (SELECT AVG(budget) FROM trips) as avg_budget
        `);
        
        res.json(stats[0]);
    } catch (error) {
        console.error('Get admin stats error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});