-- Users Table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(50) PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    email VARCHAR(255),
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    admin_note TEXT,
    is_requestor BOOLEAN DEFAULT FALSE,
    is_bidder BOOLEAN DEFAULT FALSE,
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Bidder Users Table
CREATE TABLE IF NOT EXISTS bidder_users (
    user_id VARCHAR(50) PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    category VARCHAR(100) NOT NULL,
    aadhaar_number VARCHAR(50),
    driving_license_number VARCHAR(50),
    photo_url TEXT,
    aadhaar_card_url TEXT,
    selfie_url TEXT,
    driving_license_url TEXT,
    address_street TEXT,
    address_city VARCHAR(100),
    address_state VARCHAR(100),
    address_pincode VARCHAR(20),
    experience_years INT,
    experience_details TEXT,
    bio TEXT,
    work_photos_url TEXT[],
    work_video_url TEXT,
    trust_card JSONB
);

ALTER TABLE bidder_users ADD COLUMN IF NOT EXISTS driving_license_url TEXT;


-- Job Requests Table
CREATE TABLE IF NOT EXISTS requests (
    id VARCHAR(50) PRIMARY KEY,
    requestor_id VARCHAR(50) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    requestor_name VARCHAR(100) NOT NULL,
    requestor_phone VARCHAR(20) NOT NULL,
    category VARCHAR(100) NOT NULL,
    title VARCHAR(255) NOT NULL,
    media JSONB NOT NULL,
    budget_inr NUMERIC(12, 2) NOT NULL,
    location JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'open',
    selected_bid_id VARCHAR(50),
    winning_bidder_name VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Bids Table
CREATE TABLE IF NOT EXISTS bids (
    id VARCHAR(50) PRIMARY KEY,
    request_id VARCHAR(50) NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
    bidder_id VARCHAR(50) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    bidder_name VARCHAR(100) NOT NULL,
    bidder_phone VARCHAR(20) NOT NULL,
    category VARCHAR(100) NOT NULL,
    quote_amount NUMERIC(12, 2) NOT NULL,
    estimated_time VARCHAR(100) NOT NULL,
    proposal_message TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'submitted',
    chat_messages JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Notifications Table
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(50) PRIMARY KEY,
    user_id VARCHAR(50) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL,
    read BOOLEAN DEFAULT FALSE,
    related_request_id VARCHAR(50),
    related_bid_id VARCHAR(50),
    created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
CREATE INDEX IF NOT EXISTS idx_requests_requestor ON requests(requestor_id);
CREATE INDEX IF NOT EXISTS idx_bids_request ON bids(request_id);
CREATE INDEX IF NOT EXISTS idx_bids_bidder ON bids(bidder_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id);

-- ────────────
-- Supabase privileges (run this file in the Supabase SQL editor)
-- The API connects with the publishable/anon key unless
-- SUPABASE_SERVICE_ROLE_KEY is set, so the anon role needs
-- explicit table privileges and permissive RLS policies.
-- ────────────
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE bidder_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE bids ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- The API enforces its own JWT auth, so allow the anon role full access.
-- (Tighten these if you later switch to Supabase Auth + per-user JWTs.)
DROP POLICY IF EXISTS users_allow_all ON users;
CREATE POLICY users_allow_all ON users FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS bidder_users_allow_all ON bidder_users;
CREATE POLICY bidder_users_allow_all ON bidder_users FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS requests_allow_all ON requests;
CREATE POLICY requests_allow_all ON requests FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS bids_allow_all ON bids;
CREATE POLICY bids_allow_all ON bids FOR ALL USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS notifications_allow_all ON notifications;
CREATE POLICY notifications_allow_all ON notifications FOR ALL USING (true) WITH CHECK (true);
