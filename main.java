import java.util.*;

// MAIN CLASS: Program yahan se start hota hai
public class Main {

    public static void main(String[] args) {

        Scanner input = new Scanner(System.in);

        // CourseManager ka object
        CourseManager manager = new CourseManager();

        // Sample courses add karna
        manager.addCourse(new Course("DS", "Data Structures",
                "Mr. Ahmed Khan", true));

        manager.addCourse(new Course("DB", "Database Systems",
                "Ms. Sana Ali", true));

        manager.addCourse(new Course("LA", "Linear Algebra",
                "Mr. Usman Malik", true));

        manager.addCourse(new Course("TW", "Technical Writing",
                "Ms. Ayesha Noor", true));

        manager.addCourse(new Course("MIN", "Mathematics for IT",
                "Mr. Hamza Shah", false));

        manager.addCourse(new Course("ITC", "Introduction to Computing",
                "Ms. Fatima Ahmed", false));

        manager.addCourse(new Course("ISL", "Islamic Studies",
                "Mr. Bilal Hussain", false));

        manager.addCourse(new Course("SEP", "Software Engineering",
                "Ms. Hira Tariq", false));

        // Scheduler object
        Scheduler scheduler = new Scheduler();

        int choice;

        // Main menu
        do {
            System.out.println("\n================================");
            System.out.println(" UNIVERSITY TIMETABLE RESOLVER");
            System.out.println("================================");

            System.out.println("1. View All Courses");
            System.out.println("2. Search Course");
            System.out.println("3. Run Greedy Algorithm");
            System.out.println("4. Run Backtracking Algorithm");
            System.out.println("5. View Conflicts");
            System.out.println("6. View Data Structures");
            System.out.println("0. Exit");

            System.out.print("\nEnter your choice: ");
            choice = input.nextInt();
            input.nextLine();

            switch (choice) {

                case 1:
                    manager.showCourses();
                    break;

                case 2:
                    System.out.print("Enter course code: ");
                    String code = input.nextLine();

                    manager.searchCourse(code);
                    break;

                case 3:
                    scheduler.greedy(manager.getAvailableCourses());
                    break;

                case 4:
                    scheduler.backtracking(
                            manager.getAvailableCourses());
                    break;

                case 5:
                    scheduler.showConflicts();
                    break;

                case 6:
                    DataStructures.showInfo();
                    break;

                case 0:
                    System.out.println("Program closed.");
                    break;

                default:
                    System.out.println("Invalid choice!");
            }

        } while (choice != 0);

        input.close();
    }
}


// COURSE CLASS: Course ki information store karti hai
class Course {

    String code;
    String name;
    String teacher;
    boolean available;

    Course(String code, String name,
           String teacher, boolean available) {

        this.code = code;
        this.name = name;
        this.teacher = teacher;
        this.available = available;
    }

    void display() {

        System.out.println(
            code + " | " + name +
            " | " + teacher +
            " | " + (available ? "Available" : "Unavailable")
        );
    }
}


// COURSE MANAGER: Courses ko manage karta hai
class CourseManager {

    // ArrayList: Courses ki list
    ArrayList<Course> courses = new ArrayList<>();

    // HashMap: Course code se course search karna
    HashMap<String, Course> courseMap = new HashMap<>();

    // HashSet: Unique course codes store karna
    HashSet<String> courseCodes = new HashSet<>();

    // LinkedList: Unavailable courses ki waiting list
    LinkedList<Course> waitingList = new LinkedList<>();

    void addCourse(Course course) {

        courses.add(course);
        courseMap.put(course.code, course);
        courseCodes.add(course.code);

        if (!course.available) {
            waitingList.add(course);
        }
    }

    // All courses display karna
    void showCourses() {

        System.out.println("\n--- ALL COURSES ---");

        for (Course course : courses) {
            course.display();
        }
    }

    // Course search karna
    void searchCourse(String code) {

        Course course = courseMap.get(code.toUpperCase());

        if (course != null) {
            System.out.println("\nCourse Found:");
            course.display();
        } else {
            System.out.println("Course not found!");
        }
    }

    // Sirf available courses return karna
    ArrayList<Course> getAvailableCourses() {

        ArrayList<Course> available = new ArrayList<>();

        for (Course course : courses) {

            if (course.available) {
                available.add(course);
            }
        }

        return available;
    }
}


// ASSIGNMENT CLASS: Timetable ki entry store karti hai
class Assignment {

    Course course;
    String day;
    String time;
    String room;

    Assignment(Course course, String day,
               String time, String room) {

        this.course = course;
        this.day = day;
        this.time = time;
        this.room = room;
    }

    void display() {

        System.out.println(
            course.code + " | " +
            course.name + " | " +
            day + " | " +
            time + " | Room " + room
        );
    }
}


// SCHEDULER CLASS: Timetable generate karta hai
class Scheduler {

    String[] days = {
        "Monday", "Tuesday", "Wednesday",
        "Thursday", "Friday"
    };

    String[] times = {
        "9-10 AM", "10-11 AM", "11-12 PM"
    };

    String[] rooms = {
        "101", "102", "103", "104"
    };

    // ArrayList: Generated timetable
    ArrayList<Assignment> timetable = new ArrayList<>();


    // GREEDY ALGORITHM
    // Har course ke liye pehli available slot select karta hai
    void greedy(ArrayList<Course> courses) {

        timetable.clear();

        // PriorityQueue: Courses ko priority ke saath process karna
        PriorityQueue<Course> queue =
                new PriorityQueue<>(
                    (a, b) -> a.code.compareTo(b.code)
                );

        queue.addAll(courses);

        while (!queue.isEmpty()) {

            Course course = queue.poll();

            boolean assigned = false;

            for (String day : days) {

                for (String time : times) {

                    for (String room : rooms) {

                        if (canPlace(course, day, time, room)) {

                            timetable.add(
                                new Assignment(course, day, time, room)
                            );

                            assigned = true;
                            break;
                        }
                    }

                    if (assigned) break;
                }

                if (assigned) break;
            }
        }

        System.out.println("\nGREEDY TIMETABLE");
        showTimetable();
    }


    // BACKTRACKING ALGORITHM
    // Recursion se different slots try karta hai
    void backtracking(ArrayList<Course> courses) {

        timetable.clear();

        boolean result = solve(courses, 0);

        if (result) {
            System.out.println("\nBACKTRACKING TIMETABLE");
            showTimetable();
        } else {
            System.out.println("No timetable possible!");
        }
    }


    // Recursive method
    boolean solve(ArrayList<Course> courses, int index) {

        // Base case: All courses assigned
        if (index == courses.size()) {
            return true;
        }

        Course course = courses.get(index);

        for (String day : days) {

            for (String time : times) {

                for (String room : rooms) {

                    if (canPlace(course, day, time, room)) {

                        Assignment assignment =
                            new Assignment(course, day, time, room);

                        timetable.add(assignment);

                        // Next course schedule karna
                        if (solve(courses, index + 1)) {
                            return true;
                        }

                        // Agar solution nahi mila, undo assignment
                        timetable.remove(timetable.size() - 1);
                    }
                }
            }
        }

        return false;
    }


    // CONFLICT CHECKING
    // Teacher, room aur student group ke conflicts check hote hain
    boolean canPlace(Course course, String day,
                     String time, String room) {

        for (Assignment a : timetable) {

            if (a.day.equals(day) && a.time.equals(time)) {

                // Same teacher ka conflict
                if (a.course.teacher.equals(course.teacher)) {
                    return false;
                }

                // Same room ka conflict
                if (a.room.equals(room)) {
                    return false;
                }

                // All courses same student group ke hain
                // Isliye ek time par sirf ek class hogi
                return false;
            }
        }

        return true;
    }


    // Timetable display karna
    void showTimetable() {

        System.out.println(
            "\nCOURSE | NAME | DAY | TIME | ROOM"
        );

        System.out.println("------------------------------------------");

        for (Assignment a : timetable) {
            a.display();
        }
    }


    // Conflicts display karna
    void showConflicts() {

        System.out.println("\n--- CONFLICT REPORT ---");

        boolean found = false;

        for (int i = 0; i < timetable.size(); i++) {

            for (int j = i + 1; j < timetable.size(); j++) {

                Assignment a = timetable.get(i);
                Assignment b = timetable.get(j);

                if (a.day.equals(b.day) &&
                    a.time.equals(b.time)) {

                    if (a.course.teacher.equals(b.course.teacher)) {
                        System.out.println("Teacher conflict found!");
                        found = true;
                    }

                    if (a.room.equals(b.room)) {
                        System.out.println("Room conflict found!");
                        found = true;
                    }

                    if (!a.course.code.equals(b.course.code)) {
                        System.out.println("Student group time conflict!");
                        found = true;
                    }
                }
            }
        }

        if (!found) {
            System.out.println("No conflicts found!");
        }
    }
}


// DATA STRUCTURES CLASS
// Project mein used data structures ki explanation
class DataStructures {

    static void showInfo() {

        System.out.println("\n--- DATA STRUCTURES USED ---");

        System.out.println("1. ArrayList: Stores all courses.");
        System.out.println("2. LinkedList: Stores unavailable courses.");
        System.out.println("3. HashMap: Searches courses by code.");
        System.out.println("4. HashSet: Stores unique course codes.");
        System.out.println("5. PriorityQueue: Processes courses in order.");
        System.out.println("6. Recursion: Used in Backtracking.");
    }
}
