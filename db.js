
require('dotenv').config();

const oracledb = require('oracledb');

async function connectDB() {
    try {
        const connection = await oracledb.getConnection({
            user: 'system',
            password: process.env.DB_PASSWORD,
            connectString: 'localhost:1521/XE'
        });

        console.log('Oracle Database Connected!');
        return connection;

    } catch (error) {
        console.log('Database Connection Failed:', error.message);
        throw error;
    }
}

module.exports = connectDB;
