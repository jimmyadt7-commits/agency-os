process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || "postgres://nexus:nexus@127.0.0.1:5432/nexus_test";
process.env.NEXUS_MASTER_KEY = Buffer.alloc(32, 7).toString("base64");
process.env.APP_URL = "http://localhost:3000";
process.env.NEXUS_BACKUP_DIR = "/tmp/nexus-test-backups";
