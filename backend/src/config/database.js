import mysql from "mysql2/promise";
import "dotenv/config";

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  allowPublicKeyRetrieval: true,
  timezone: "Z",
});

// Keep MySQL session timezone strictly in UTC so TIMESTAMP and DATETIME values match Node UTC Dates.
pool.on("connection", (conn) => {
  conn.query("SET time_zone = '+00:00'");
});

export default pool;
