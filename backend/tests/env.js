// Tests use their own database and fake secrets. They never touch real data.
process.env.NODE_ENV = "test";
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || "postgresql://postgres:postgres@localhost:5433/barberbook_test";
process.env.JWT_SECRET = "test-secret-test-secret-test-secret";
process.env.RAZORPAY_KEY_ID = "rzp_test_fake";
process.env.RAZORPAY_KEY_SECRET = "fake-key-secret";
process.env.RAZORPAY_WEBHOOK_SECRET = "fake-webhook-secret";
