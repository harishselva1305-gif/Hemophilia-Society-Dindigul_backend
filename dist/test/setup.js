"use strict";
process.env.NODE_ENV = "test";
process.env.DATABASE_URL ||= "postgresql://hsd:hsd_dev_password@localhost:5432/hsd?schema=public";
process.env.JWT_SECRET ||= "test-jwt-secret-value-32chars";
process.env.CLIENT_ORIGIN ||= "http://localhost:5173";
process.env.RAZORPAY_WEBHOOK_SECRET ||= "whsec_test_value";
process.env.RAZORPAY_KEY_ID ||= "";
process.env.RAZORPAY_KEY_SECRET ||= "";
