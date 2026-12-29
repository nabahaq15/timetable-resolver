
const http = require('http');
const fs = require('fs');
const path = require('path');
const connectDB = require('./db');
const oracledb = require('oracledb');

const server = http.createServer(async (req, res) => {

    const url = req.url.split('?')[0];

    // JSON RESPONSE FUNCTION
    function sendJSON(status, data) {
        res.writeHead(status, {
            'Content-Type': 'application/json'
        });

        res.end(JSON.stringify(data));
    }


    // API 1: LOAD TIMETABLE
    if (url === '/api/timetable' && req.method === 'GET') {

        let connection;

        try {

            connection = await connectDB();

            const result = await connection.execute(`
                SELECT
                    T.SCHEDULE_ID,
                    T.WEEK_DAY,
                    C.COURSE_NAME,
                    TE.TEACHER_NAME,
                    R.ROOM_NAME,
                    TS.SLOT_TIME,
                    SG.GROUP_NAME
                FROM TIMETABLE T
                JOIN COURSE C
                    ON T.COURSE_CODE = C.COURSE_CODE
                JOIN TEACHER TE
                    ON C.TEACHER_ID = TE.TEACHER_ID
                JOIN ROOM R
                    ON T.ROOM_ID = R.ROOM_ID
                JOIN TIME_SLOT TS
                    ON T.SLOT_ID = TS.SLOT_ID
                JOIN STUDENT_GROUP SG
                    ON T.GROUP_ID = SG.GROUP_ID
                ORDER BY T.SCHEDULE_ID
            `, [], {
                outFormat: oracledb.OUT_FORMAT_OBJECT
            });

            sendJSON(200, result.rows);

        } catch (error) {

            console.log(error);
            sendJSON(500, { error: error.message });

        } finally {

            if (connection) await connection.close();

        }

        return;
    }


    // API 2: LOAD COURSES
    if (url === '/api/courses' && req.method === 'GET') {

        let connection;

        try {

            connection = await connectDB();

            const result = await connection.execute(`
                SELECT COURSE_CODE, COURSE_NAME
                FROM COURSE
                ORDER BY COURSE_CODE
            `, [], {
                outFormat: oracledb.OUT_FORMAT_OBJECT
            });

            sendJSON(200, result.rows);

        } catch (error) {

            console.log(error);
            sendJSON(500, { error: error.message });

        } finally {

            if (connection) await connection.close();

        }

        return;
    }


    // API 3: GENERATE TIMETABLE
    if (url === '/api/generate' && req.method === 'POST') {

        let connection;

        try {

            // Read data sent from HTML
            let body = '';

            await new Promise((resolve, reject) => {

                req.on('data', chunk => {
                    body += chunk;

                    if (body.length > 100000) {
                        reject(new Error('Request too large'));
                    }
                });

                req.on('end', resolve);
                req.on('error', reject);

            });

            const {
                algorithm,
                room,
                day,
                time
            } = JSON.parse(body || '{}');


            // Validate selections
            if (!algorithm || !room || !day || !time) {

                sendJSON(400, {
                    error: 'Please select algorithm, classroom, day and time slot.'
                });

                return;
            }


            connection = await connectDB();


            // Get courses and teachers
            const courseResult = await connection.execute(`
                SELECT
                    C.COURSE_CODE,
                    C.COURSE_NAME,
                    C.TEACHER_ID,
                    TE.TEACHER_NAME
                FROM COURSE C
                JOIN TEACHER TE
                    ON C.TEACHER_ID = TE.TEACHER_ID
                ORDER BY C.COURSE_CODE
            `, [], {
                outFormat: oracledb.OUT_FORMAT_OBJECT
            });


            // Get classrooms
            const roomResult = await connection.execute(`
                SELECT ROOM_ID, ROOM_NAME
                FROM ROOM
                ORDER BY ROOM_ID
            `, [], {
                outFormat: oracledb.OUT_FORMAT_OBJECT
            });


            // Get time slots
            const slotResult = await connection.execute(`
                SELECT SLOT_ID, SLOT_TIME
                FROM TIME_SLOT
                ORDER BY SLOT_ID
            `, [], {
                outFormat: oracledb.OUT_FORMAT_OBJECT
            });


            // Get student groups
            const groupResult = await connection.execute(`
                SELECT GROUP_ID, GROUP_NAME
                FROM STUDENT_GROUP
                ORDER BY GROUP_ID
            `, [], {
                outFormat: oracledb.OUT_FORMAT_OBJECT
            });


            const courses = courseResult.rows;
            const rooms = roomResult.rows;
            const slots = slotResult.rows;
            const groups = groupResult.rows;


            // Check database records
            if (
                courses.length === 0 ||
                rooms.length === 0 ||
                slots.length === 0 ||
                groups.length === 0
            ) {

                sendJSON(400, {
                    error: 'Database records are missing. Check courses, rooms, slots and groups.'
                });

                return;
            }


           
// Find selected classroom and time
const selectedRoom = rooms.find(r => {
    const databaseRoom = String(r.ROOM_NAME).trim();
    const websiteRoom = String(room).trim();

    return databaseRoom === websiteRoom.replace(/^Room\s*/i, '');
});

const timeMap = {
    "09:00 AM - 10:00 AM": "9-10 AM",
    "10:00 AM - 11:00 AM": "10-11 AM",
    "11:00 AM - 12:00 PM": "11-12 PM"
};

const selectedSlot = slots.find(s => {
    const databaseTime = String(s.SLOT_TIME).trim();
    const websiteTime = String(time).trim();

    return databaseTime === websiteTime ||
           databaseTime === timeMap[websiteTime];
});



            if (!selectedRoom || !selectedSlot) {

                sendJSON(400, {
                    error: 'Selected classroom or time slot was not found in database.'
                });

                return;
            }


            // Use the first student group
            const group = groups[0];


            // Available days
            const days = [
                'Monday',
                'Tuesday',
                'Wednesday',
                'Thursday',
                'Friday'
            ];


            // Create possible scheduling positions
            const positions = [];

            days.forEach(d => {

                rooms.forEach(r => {

                    slots.forEach(s => {

                        positions.push({
                            day: d,
                            roomId: r.ROOM_ID,
                            roomName: r.ROOM_NAME,
                            slotId: s.SLOT_ID,
                            slotTime: s.SLOT_TIME,
                            groupId: group.GROUP_ID,
                            groupName: group.GROUP_NAME
                        });

                    });

                });

            });


            // Put selected options first
            positions.sort((a, b) => {

                function score(p) {

                    let points = 0;

                    if (p.day === day) points += 1;

                    if (p.roomId == selectedRoom.ROOM_ID) {
                        points += 1;
                    }

                    if (p.slotId == selectedSlot.SLOT_ID) {
                        points += 1;
                    }

                    return points;
                }

                return score(b) - score(a);

            });


            // CHECK SCHEDULING CONFLICTS
            function hasConflict(course, position, scheduled) {

                return scheduled.some(item => {

                    if (
                        item.day !== position.day ||
                        item.slotId != position.slotId
                    ) {
                        return false;
                    }

                    // Same student group
                    if (item.groupId == position.groupId) {
                        return true;
                    }

                    // Same teacher
                    if (item.teacherId == course.TEACHER_ID) {
                        return true;
                    }

                    // Same classroom
                    if (item.roomId == position.roomId) {
                        return true;
                    }

                    return false;

                });
            }


            // GREEDY ALGORITHM
            function greedyAlgorithm() {

                const scheduled = [];
                const unscheduled = [];

                for (const course of courses) {

                    let assigned = false;

                    for (const position of positions) {

                        if (!hasConflict(course, position, scheduled)) {

                            scheduled.push({

                                ...position,

                                courseCode: course.COURSE_CODE,
                                courseName: course.COURSE_NAME,
                                teacherId: course.TEACHER_ID,
                                teacherName: course.TEACHER_NAME

                            });

                            assigned = true;
                            break;
                        }
                    }

                    if (!assigned) {
                        unscheduled.push(course.COURSE_NAME);
                    }
                }

                return {
                    scheduled,
                    unscheduled,
                    success: unscheduled.length === 0
                };
            }


            // BACKTRACKING ALGORITHM
            function backtrackingAlgorithm() {

                const scheduled = [];

                function solve(index) {

                    // All courses scheduled
                    if (index === courses.length) {
                        return true;
                    }

                    const course = courses[index];

                    for (const position of positions) {

                        if (!hasConflict(course, position, scheduled)) {

                            scheduled.push({

                                ...position,

                                courseCode: course.COURSE_CODE,
                                courseName: course.COURSE_NAME,
                                teacherId: course.TEACHER_ID,
                                teacherName: course.TEACHER_NAME

                            });

                            if (solve(index + 1)) {
                                return true;
                            }

                            // Backtrack
                            scheduled.pop();
                        }
                    }

                    return false;
                }


                const success = solve(0);

                return {
                    scheduled: success ? scheduled : [],
                    unscheduled: success
                        ? []
                        : courses.map(c => c.COURSE_NAME),
                    success
                };
            }


            // SELECT ALGORITHM
            let result;

            if (algorithm === 'Greedy Algorithm') {

                result = greedyAlgorithm();

            } else if (algorithm === 'Backtracking Algorithm') {

                result = backtrackingAlgorithm();

            } else {

                sendJSON(400, {
                    error: 'Invalid algorithm selected.'
                });

                return;
            }


            // FORMAT RESULT FOR WEBSITE
            const timetable = result.scheduled.map(item => ({

                COURSE_CODE: item.courseCode,
                COURSE_NAME: item.courseName,
                TEACHER_NAME: item.teacherName,
                WEEK_DAY: item.day,
                SLOT_TIME: item.slotTime,
                ROOM_NAME: item.roomName,
                GROUP_NAME: item.groupName

            }));


            // Send generated timetable
            sendJSON(200, {

                algorithm: algorithm,

                success: result.success,

                totalCourses: courses.length,

                scheduledCount: timetable.length,

                unscheduled: result.unscheduled,

                timetable: timetable

            });

        } catch (error) {

            console.log(error);

            sendJSON(500, {
                error: error.message
            });

        } finally {

            if (connection) await connection.close();

        }

        return;
    }


    // HTML AND CSS FILES
    const fileName = url === '/' ? 'index.html' : url.slice(1);

    if (!['index.html', 'style.css'].includes(fileName)) {

        res.writeHead(404);
        res.end('Not Found');

        return;
    }


    fs.readFile(path.join(__dirname, fileName), (error, data) => {

        if (error) {

            res.writeHead(404);
            res.end('File not found');

            return;
        }

        res.writeHead(200, {

            'Content-Type': fileName.endsWith('.css')
                ? 'text/css'
                : 'text/html'

        });

        res.end(data);

    });

});


// START SERVER
server.listen(3000, () => {

    console.log('Server running at http://localhost:3000');

});
