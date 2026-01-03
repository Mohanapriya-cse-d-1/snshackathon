const express = require('express');
const router = express.Router();
const pool = require('../db');
const authenticateToken = require('../middleware/auth');

// Get all trips for a user
router.get('/my-trips', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        
        const [trips] = await pool.execute(`
            SELECT 
                t.*,
                COUNT(DISTINCT ts.id) as city_count,
                COUNT(DISTINCT ta.id) as activity_count,
                DATEDIFF(t.end_date, t.start_date) + 1 as total_days
            FROM trips t
            LEFT JOIN trip_stops ts ON t.id = ts.trip_id
            LEFT JOIN trip_activities ta ON ts.id = ta.trip_stop_id
            WHERE t.user_id = ?
            GROUP BY t.id
            ORDER BY t.start_date DESC, t.created_at DESC
        `, [userId]);
        
        res.json({ success: true, trips });
    } catch (error) {
        console.error('Get trips error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// Get single trip with details
router.get('/trips/:id', authenticateToken, async (req, res) => {
    try {
        const tripId = req.params.id;
        const userId = req.user.id;
        
        // Get trip info
        const [trip] = await pool.execute(`
            SELECT * FROM trips 
            WHERE id = ? AND user_id = ?
        `, [tripId, userId]);
        
        if (trip.length === 0) {
            return res.status(404).json({ success: false, error: 'Trip not found' });
        }
        
        // Get trip stops with city info
        const [stops] = await pool.execute(`
            SELECT ts.*, c.name as city_name, c.image_url as city_image
            FROM trip_stops ts
            JOIN cities c ON ts.city_id = c.id
            WHERE ts.trip_id = ?
            ORDER BY ts.order_index
        `, [tripId]);
        
        // Get trip activities
        const [activities] = await pool.execute(`
            SELECT ta.* FROM trip_activities ta
            JOIN trip_stops ts ON ta.trip_stop_id = ts.id
            WHERE ts.trip_id = ?
            ORDER BY ta.date, ta.start_time
        `, [tripId]);
        
        res.json({ 
            success: true, 
            trip: trip[0], 
            stops, 
            activities 
        });
    } catch (error) {
        console.error('Get trip error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// Create new trip
router.post('/trips', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, description, start_date, end_date, total_budget, cover_photo } = req.body;
        
        const [result] = await pool.execute(`
            INSERT INTO trips (user_id, name, description, start_date, end_date, total_budget, cover_photo, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'draft')
        `, [userId, name, description, start_date, end_date, total_budget, cover_photo]);
        
        res.status(201).json({ 
            success: true, 
            message: 'Trip created successfully',
            tripId: result.insertId 
        });
    } catch (error) {
        console.error('Create trip error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// Update trip
router.put('/trips/:id', authenticateToken, async (req, res) => {
    try {
        const tripId = req.params.id;
        const userId = req.user.id;
        const { name, description, start_date, end_date, total_budget, cover_photo, status } = req.body;
        
        const [result] = await pool.execute(`
            UPDATE trips 
            SET name = ?, description = ?, start_date = ?, end_date = ?, 
                total_budget = ?, cover_photo = ?, status = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ? AND user_id = ?
        `, [name, description, start_date, end_date, total_budget, cover_photo, status, tripId, userId]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, error: 'Trip not found' });
        }
        
        res.json({ success: true, message: 'Trip updated successfully' });
    } catch (error) {
        console.error('Update trip error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// Delete trip
router.delete('/trips/:id', authenticateToken, async (req, res) => {
    try {
        const tripId = req.params.id;
        const userId = req.user.id;
        
        const [result] = await pool.execute(`
            DELETE FROM trips WHERE id = ? AND user_id = ?
        `, [tripId, userId]);
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, error: 'Trip not found' });
        }
        
        res.json({ success: true, message: 'Trip deleted successfully' });
    } catch (error) {
        console.error('Delete trip error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

// Search trips with filters
router.get('/trips/search', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { search, status, sort_by = 'date' } = req.query;
        
        let query = `
            SELECT 
                t.*,
                COUNT(DISTINCT ts.id) as city_count,
                COUNT(DISTINCT ta.id) as activity_count
            FROM trips t
            LEFT JOIN trip_stops ts ON t.id = ts.trip_id
            LEFT JOIN trip_activities ta ON ts.id = ta.trip_stop_id
            WHERE t.user_id = ?
        `;
        
        const params = [userId];
        
        if (search) {
            query += ` AND (t.name LIKE ? OR t.description LIKE ?)`;
            params.push(`%${search}%`, `%${search}%`);
        }
        
        if (status && status !== 'all') {
            query += ` AND t.status = ?`;
            params.push(status);
        }
        
        query += ` GROUP BY t.id`;
        
        // Sorting
        switch(sort_by) {
            case 'name':
                query += ` ORDER BY t.name ASC`;
                break;
            case 'budget':
                query += ` ORDER BY t.total_budget DESC`;
                break;
            case 'date_old':
                query += ` ORDER BY t.start_date ASC`;
                break;
            default: // 'date'
                query += ` ORDER BY t.start_date DESC`;
        }
        
        const [trips] = await pool.execute(query, params);
        res.json({ success: true, trips });
    } catch (error) {
        console.error('Search trips error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});

module.exports = router;