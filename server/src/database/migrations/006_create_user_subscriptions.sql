ALTER TABLE users
    ADD COLUMN payment_plan ENUM('1_bulan', '1_tahun') NULL,
    ADD COLUMN paid_at DATETIME NULL,
    ADD COLUMN paid_until DATETIME NULL,

    ADD INDEX idx_users_paid_until (paid_until);
