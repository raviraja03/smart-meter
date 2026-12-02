
const bcrypt = require("bcryptjs");
const pool = require("./db");

async function setPassword() {
    const employeeId = 103766;

    // Enter a temporary password for local testing.
    const password = "YourNewTemporaryPassword123!";

    try {
        const hashedPassword = await bcrypt.hash(password, 12);

        const result = await pool.query(
            `UPDATE smftrs.users
             SET password_hash = $1
             WHERE user_id = $2
             RETURNING user_id, name`,
            [hashedPassword, employeeId]
        );

        if (result.rowCount === 0) {
            console.log("User not found. No password was changed.");
        } else {
            console.log("Password set successfully for:", result.rows[0].name);
            console.log("User ID:", result.rows[0].user_id);
            console.log("Temporary password: ChangeMe123!");
            console.log("Change this temporary password before real use.");
        }
    } catch (error) {
        console.error("Password setup failed:", error.message);
    } finally {
        await pool.end();
    }
}

setPassword();