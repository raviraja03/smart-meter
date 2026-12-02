const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const { Pool } = require("pg");

function getRequiredEnvironmentVariable(name) {
    const value = process.env[name];
    if (typeof value !== "string" || value.trim() === "") {
        throw new Error(`Missing required database configuration: ${name}`);
    }

    return value.trim();
}

const connectionString = process.env.DATABASE_URL;
let pool;

if (typeof connectionString === "string" && connectionString.trim() !== "") {
    pool = new Pool({ connectionString: connectionString.trim() });
} else {
    const port = Number(getRequiredEnvironmentVariable("DB_PORT"));
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("Database configuration DB_PORT must be a valid port number");
    }

    pool = new Pool({
        user: getRequiredEnvironmentVariable("DB_USER"),
        host: getRequiredEnvironmentVariable("DB_HOST"),
        database: getRequiredEnvironmentVariable("DB_NAME"),
        password: getRequiredEnvironmentVariable("DB_PASSWORD"),
        port
    });
}

module.exports = pool;