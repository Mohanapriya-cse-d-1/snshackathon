-- Create Database
CREATE DATABASE IF NOT EXISTS globe_trotter;
USE globe_trotter;

-- Users Table
CREATE TABLE users (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    profile_picture VARCHAR(255),
    bio TEXT,
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Countries Table
CREATE TABLE countries (
    code VARCHAR(2) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    currency VARCHAR(3),
    language VARCHAR(50)
);

-- Cities Table
CREATE TABLE cities (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL,
    country_code VARCHAR(2),
    description TEXT,
    image_url VARCHAR(255),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    popularity INT DEFAULT 0,
    FOREIGN KEY (country_code) REFERENCES countries(code)
);

-- City Info (Cost Index, etc.)
CREATE TABLE city_info (
    id INT PRIMARY KEY AUTO_INCREMENT,
    city_id INT,
    cost_index DECIMAL(5,2),
    hotel_night_price DECIMAL(8,2),
    meal_price DECIMAL(8,2),
    transport_day_price DECIMAL(8,2),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (city_id) REFERENCES cities(id)
);

-- Trips Table
CREATE TABLE trips (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    start_date DATE,
    end_date DATE,
    budget DECIMAL(12,2),
    cover_photo VARCHAR(255),
    share_id VARCHAR(50) UNIQUE,
    is_public BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Trip Stops (Cities in a trip)
CREATE TABLE trip_stops (
    id INT PRIMARY KEY AUTO_INCREMENT,
    trip_id INT,
    city_id INT,
    arrival_date DATE,
    departure_date DATE,
    accommodation_cost DECIMAL(10,2),
    transport_cost DECIMAL(10,2),
    notes TEXT,
    order_index INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE,
    FOREIGN KEY (city_id) REFERENCES cities(id)
);

-- Activity Categories
CREATE TABLE activity_categories (
    id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(50) NOT NULL,
    icon VARCHAR(50)
);

-- Activities Table
CREATE TABLE activities (
    id INT PRIMARY KEY AUTO_INCREMENT,
    city_id INT,
    stop_id INT,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    type VARCHAR(50),
    price DECIMAL(10,2),
    duration_hours DECIMAL(4,1),
    image_url VARCHAR(255),
    location VARCHAR(255),
    website VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (city_id) REFERENCES cities(id),
    FOREIGN KEY (stop_id) REFERENCES trip_stops(id) ON DELETE CASCADE
);

-- Activity Tags (for filtering)
CREATE TABLE activity_tags (
    id INT PRIMARY KEY AUTO_INCREMENT,
    activity_id INT,
    tag VARCHAR(50),
    FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
);

-- User Saved Activities
CREATE TABLE user_saved_activities (
    id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    activity_id INT,
    saved_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE,
    UNIQUE KEY unique_save (user_id, activity_id)
);

-- Trip Expenses
CREATE TABLE trip_expenses (
    id INT PRIMARY KEY AUTO_INCREMENT,
    trip_id INT,
    category VARCHAR(50),
    amount DECIMAL(10,2),
    description VARCHAR(255),
    date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (trip_id) REFERENCES trips(id) ON DELETE CASCADE
);

-- Insert Sample Data

-- Countries
INSERT INTO countries (code, name, currency, language) VALUES
('US', 'United States', 'USD', 'English'),
('FR', 'France', 'EUR', 'French'),
('IT', 'Italy', 'EUR', 'Italian'),
('JP', 'Japan', 'JPY', 'Japanese'),
('TH', 'Thailand', 'THB', 'Thai'),
('ES', 'Spain', 'EUR', 'Spanish');

-- Cities with attractive images
INSERT INTO cities (name, country_code, description, image_url, latitude, longitude) VALUES
('New York', 'US', 'The city that never sleeps', 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=1200&h=800&fit=crop', 40.7128, -74.0060),
('Paris', 'FR', 'City of Love and Lights', 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=1200&h-800&fit=crop', 48.8566, 2.3522),
('Rome', 'IT', 'Eternal City with ancient history', 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=1200&h=800&fit=crop', 41.9028, 12.4964),
('Tokyo', 'JP', 'Vibrant metropolis blending tradition and modernity', 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&h=800&fit=crop', 35.6762, 139.6503),
('Bangkok', 'TH', 'City of Angels with vibrant street life', 'https://images.unsplash.com/photo-1563492065599-3520f775eeed?w=1200&h=800&fit=crop', 13.7563, 100.5018),
('Barcelona', 'ES', 'Artistic city with Gaudí architecture', 'https://images.unsplash.com/photo-1583422409516-2895a77efded?w=1200&h=800&fit=crop', 41.3851, 2.1734),
('Kyoto', 'JP', 'Ancient capital with temples and gardens', 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=1200&h=800&fit=crop', 35.0116, 135.7681),
('Florence', 'IT', 'Renaissance art and architecture', 'https://images.unsplash.com/photo-1543429258-04b07b6c59c6?w=1200&h=800&fit=crop', 43.7696, 11.2558),
('Chiang Mai', 'TH', 'Cultural heart of Northern Thailand', 'https://images.unsplash.com/photo-1548013146-72479768bada?w=1200&h=800&fit=crop', 18.7883, 98.9853),
('San Francisco', 'US', 'Golden Gate and tech innovation', 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=1200&h=800&fit=crop', 37.7749, -122.4194);

-- Activities
INSERT INTO activities (city_id, name, description, type, price, duration_hours, image_url) VALUES
(1, 'Statue of Liberty Tour', 'Guided tour of the iconic Statue of Liberty', 'Sightseeing', 45.00, 3.5, 'https://images.unsplash.com/photo-1548013146-72479768bada?w=800&h=600&fit=crop'),
(1, 'Broadway Show', 'Experience world-class theater on Broadway', 'Entertainment', 120.00, 2.5, 'https://images.unsplash.com/photo-1507924538820-ede94a04019d?w=800&h=600&fit=crop'),
(2, 'Eiffel Tower Visit', 'Ascend to the top of Paris most famous landmark', 'Sightseeing', 28.00, 2.0, 'https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=800&h=600&fit=crop'),
(2, 'Louvre Museum', 'Explore the world largest art museum', 'Museum', 17.00, 4.0, 'https://images.unsplash.com/photo-1562602839-5113f51d5b8c?w=800&h=600&fit=crop'),
(3, 'Colosseum Tour', 'Ancient Roman amphitheater guided tour', 'Historical', 20.00, 2.5, 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800&h=600&fit=crop'),
(4, 'Senso-ji Temple', 'Visit Tokyo oldest temple in Asakusa', 'Cultural', 0.00, 1.5, 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=800&h=600&fit=crop'),
(4, 'Shibuya Crossing', 'Experience the world busiest pedestrian crossing', 'Sightseeing', 0.00, 1.0, 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&h=600&fit=crop'),
(5, 'Grand Palace', 'Visit the former royal residence', 'Historical', 18.00, 3.0, 'https://images.unsplash.com/photo-1563492065599-3520f775eeed?w=800&h=600&fit=crop'),
(6, 'Sagrada Familia', 'Gaudí masterpiece basilica', 'Architecture', 30.00, 2.0, 'https://images.unsplash.com/photo-1583422409516-2895a77efded?w=800&h=600&fit=crop');

-- Create indexes for performance
CREATE INDEX idx_trips_user_id ON trips(user_id);
CREATE INDEX idx_trip_stops_trip_id ON trip_stops(trip_id);
CREATE INDEX idx_activities_city_id ON activities(city_id);
CREATE INDEX idx_activities_stop_id ON activities(stop_id);
CREATE INDEX idx_cities_country ON cities(country_code);