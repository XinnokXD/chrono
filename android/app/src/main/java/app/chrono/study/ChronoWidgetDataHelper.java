package app.chrono.study;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/* JADX INFO: loaded from: classes.dex */
public final class ChronoWidgetDataHelper {
    public static final String KEY_OFFSET_DATE_PREFIX = "offset_date_";
    public static final String KEY_OFFSET_PREFIX = "offset_widget_";
    public static final String KEY_PENDING_DONE_TASKS = "pending_done_task_ids";
    public static final String KEY_STATE_JSON = "state_json";
    public static final String PREFS_NAME = "chrono_widget_prefs";
    private static final String[] THAI_DAYS_FULL = {"วันอาทิตย์", "วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์"};
    private static final String[] THAI_DAYS_SHORT = {"อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."};
    private static final String[] THAI_MONTHS_SHORT = {"ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."};

    public static class ClassItem {
        public String code;
        public String color;
        public int day;
        public int endMinutes;
        public String endTime;
        public String id;
        public String instructor;
        public String name;
        public String room;
        public int startMinutes;
        public String startTime;
    }

    public static class NextClassInfo {
        public static final int MODE_EMPTY = 3;
        public static final int MODE_LIVE = 0;
        public static final int MODE_NEXT_DAY = 2;
        public static final int MODE_WAIT_TODAY = 1;
        public long nextRefreshMillis;
        public int mode = 3;
        public String statusPill = "✓ วันว่าง";
        public String code = "CHRONO";
        public String name = "ไม่มีคาบเรียน";
        public String countdown = "แตะเพื่อเพิ่มตารางเรียน";
        public String timeRange = "—";
        public String room = "";
        public String color = "#06b6d4";
        public int progressPercent = 0;
    }

    public static class StatusSummary {
        public static final int MODE_DONE = 2;
        public static final int MODE_LIVE = 0;
        public static final int MODE_WAIT = 1;
        public String activeClassId;
        public String detail;
        public String label;
        public int mode;
        public String nextClassId;
        public long nextTransitionMillis;
    }

    public static class TaskItem {
        public String category;
        public String courseCode;
        public long dueMillis;
        public String dueShort;
        public String id;
        public boolean overdue;
        public String title;
        public boolean urgent;
    }

    public static class TasksFooterSummary {
        public String soonestDueShort;
        public String soonestTitle;
        public int upcoming48hCount;
        public int urgentCount;
    }

    private ChronoWidgetDataHelper() {
    }

    public static int calendarToJsDay(Calendar calendar) {
        return calendar.get(7) - 1;
    }

    public static NextClassInfo computeNextClassInfo(Context context) {
        NextClassInfo nextClassInfo = new NextClassInfo();
        Calendar calendar = Calendar.getInstance();
        int iCalendarToJsDay = calendarToJsDay(calendar);
        int i = (calendar.get(11) * 60) + calendar.get(12);
        List<ClassItem> classesForJsDay = getClassesForJsDay(context, iCalendarToJsDay);
        long jCurrentTimeMillis = System.currentTimeMillis();
        nextClassInfo.nextRefreshMillis = jCurrentTimeMillis + 900000;
        for (ClassItem classItem : classesForJsDay) {
            if (classItem.endMinutes > classItem.startMinutes && i >= classItem.startMinutes && i < classItem.endMinutes) {
                int iMax = Math.max(1, classItem.endMinutes - classItem.startMinutes);
                int iMax2 = Math.max(0, i - classItem.startMinutes);
                int iMax3 = Math.max(1, classItem.endMinutes - i);
                nextClassInfo.mode = 0;
                nextClassInfo.statusPill = "● กำลังเรียน";
                nextClassInfo.code = classItem.code;
                nextClassInfo.name = classItem.name;
                nextClassInfo.countdown = "เหลือ " + formatShortMinutes(iMax3);
                nextClassInfo.timeRange = classItem.startTime + "–" + classItem.endTime;
                nextClassInfo.room = classItem.room;
                nextClassInfo.color = classItem.color;
                nextClassInfo.progressPercent = Math.max(2, Math.min(100, (iMax2 * 100) / iMax));
                Calendar calendar2 = (Calendar) calendar.clone();
                calendar2.set(11, classItem.endMinutes / 60);
                calendar2.set(12, classItem.endMinutes % 60);
                calendar2.set(13, 2);
                nextClassInfo.nextRefreshMillis = Math.min(calendar2.getTimeInMillis(), jCurrentTimeMillis + 300000);
                return nextClassInfo;
            }
        }
        for (ClassItem classItem2 : classesForJsDay) {
            if (i < classItem2.startMinutes) {
                int iMax4 = Math.max(1, classItem2.startMinutes - i);
                nextClassInfo.mode = 1;
                nextClassInfo.statusPill = "◷ คาบถัดไปวันนี้";
                nextClassInfo.code = classItem2.code;
                nextClassInfo.name = classItem2.name;
                nextClassInfo.countdown = "เริ่มใน " + formatShortMinutes(iMax4);
                nextClassInfo.timeRange = classItem2.startTime + "–" + classItem2.endTime;
                nextClassInfo.room = classItem2.room;
                nextClassInfo.color = classItem2.color;
                Calendar calendar3 = (Calendar) calendar.clone();
                calendar3.set(11, classItem2.startMinutes / 60);
                calendar3.set(12, classItem2.startMinutes % 60);
                calendar3.set(13, 2);
                nextClassInfo.nextRefreshMillis = Math.min(calendar3.getTimeInMillis(), jCurrentTimeMillis + (iMax4 <= 60 ? 300000L : 900000L));
                return nextClassInfo;
            }
        }
        int i2 = 1;
        while (i2 <= 7) {
            int i3 = (iCalendarToJsDay + i2) % 7;
            List<ClassItem> classesForJsDay2 = getClassesForJsDay(context, i3);
            if (!classesForJsDay2.isEmpty()) {
                ClassItem classItem3 = classesForJsDay2.get(0);
                String str = i2 == 1 ? "พรุ่งนี้" : THAI_DAYS_SHORT[i3];
                nextClassInfo.mode = 2;
                nextClassInfo.statusPill = classesForJsDay.isEmpty() ? "✓ วันว่าง • ถัดไป" : "✓ ครบแล้ว • ถัดไป";
                nextClassInfo.code = classItem3.code;
                nextClassInfo.name = classItem3.name;
                nextClassInfo.countdown = str + " " + classItem3.startTime;
                nextClassInfo.timeRange = classItem3.startTime + "–" + classItem3.endTime;
                nextClassInfo.room = classItem3.room;
                nextClassInfo.color = classItem3.color;
                return nextClassInfo;
            }
            i2++;
        }
        return nextClassInfo;
    }

    public static StatusSummary computeTodayStatus(Context context) {
        StatusSummary statusSummary = new StatusSummary();
        Calendar calendar = Calendar.getInstance();
        int iCalendarToJsDay = calendarToJsDay(calendar);
        int i = (calendar.get(11) * 60) + calendar.get(12);
        List<ClassItem> classesForJsDay = getClassesForJsDay(context, iCalendarToJsDay);
        Calendar calendar2 = (Calendar) calendar.clone();
        calendar2.add(6, 1);
        calendar2.set(11, 0);
        calendar2.set(12, 0);
        calendar2.set(13, 5);
        calendar2.set(14, 0);
        statusSummary.nextTransitionMillis = calendar2.getTimeInMillis();
        Iterator<ClassItem> it = classesForJsDay.iterator();
        while (true) {
            if (!it.hasNext()) {
                for (ClassItem classItem : classesForJsDay) {
                    if (i < classItem.startMinutes) {
                        int iMax = Math.max(1, classItem.startMinutes - i);
                        statusSummary.mode = 1;
                        statusSummary.label = "◷ รอเข้าเรียน";
                        statusSummary.nextClassId = classItem.id;
                        StringBuilder sb = new StringBuilder();
                        sb.append(classItem.code);
                        sb.append(" เริ่ม ");
                        sb.append(classItem.startTime);
                        sb.append(" (อีก ");
                        sb.append(formatShortMinutes(iMax));
                        sb.append(")");
                        sb.append(classItem.room.isEmpty() ? "" : " • " + classItem.room);
                        statusSummary.detail = sb.toString();
                        Calendar calendar3 = (Calendar) calendar.clone();
                        calendar3.set(11, classItem.startMinutes / 60);
                        calendar3.set(12, classItem.startMinutes % 60);
                        calendar3.set(13, 2);
                        statusSummary.nextTransitionMillis = calendar3.getTimeInMillis();
                        return statusSummary;
                    }
                }
                statusSummary.mode = 2;
                statusSummary.label = classesForJsDay.isEmpty() ? "✓ วันว่าง" : "✓ เรียนครบแล้ว";
                int i2 = 1;
                while (i2 <= 7) {
                    int i3 = (iCalendarToJsDay + i2) % 7;
                    List<ClassItem> classesForJsDay2 = getClassesForJsDay(context, i3);
                    if (!classesForJsDay2.isEmpty()) {
                        ClassItem classItem2 = classesForJsDay2.get(0);
                        statusSummary.detail = "ถัดไป " + (i2 == 1 ? "พรุ่งนี้" : THAI_DAYS_FULL[i3]) + " " + classItem2.startTime + " • " + classItem2.code;
                        return statusSummary;
                    }
                    i2++;
                }
                statusSummary.detail = "แตะเพื่อเพิ่มตารางเรียนใน Chrono";
                return statusSummary;
            }
            ClassItem next = it.next();
            if (next.endMinutes > next.startMinutes && i >= next.startMinutes && i < next.endMinutes) {
                int iMax2 = Math.max(1, next.endMinutes - i);
                statusSummary.mode = 0;
                statusSummary.label = "● กำลังเรียน";
                statusSummary.activeClassId = next.id;
                StringBuilder sb2 = new StringBuilder();
                sb2.append(next.code);
                sb2.append(" • เหลือ ");
                sb2.append(formatShortMinutes(iMax2));
                sb2.append(next.room.isEmpty() ? "" : " • " + next.room);
                statusSummary.detail = sb2.toString();
                Calendar calendar4 = (Calendar) calendar.clone();
                calendar4.set(11, next.endMinutes / 60);
                calendar4.set(12, next.endMinutes % 60);
                calendar4.set(13, 2);
                statusSummary.nextTransitionMillis = calendar4.getTimeInMillis();
                return statusSummary;
            }
        }
    }

    /* JADX WARN: Multi-variable type inference failed */
    /* JADX WARN: Type inference failed for: r6v1 */
    /* JADX WARN: Type inference failed for: r6v2, types: [boolean, int] */
    /* JADX WARN: Type inference failed for: r6v3 */
    public static TasksFooterSummary computeUpcomingTasksFooter(Context context) {
        Date date;
        TasksFooterSummary tasksFooterSummary = new TasksFooterSummary();
        String strLoadStateJson = loadStateJson(context);
        if (strLoadStateJson != null && !strLoadStateJson.isEmpty()) {
            try {
                JSONArray jSONArrayOptJSONArray = new JSONObject(strLoadStateJson).optJSONArray("tasks");
                if (jSONArrayOptJSONArray == null) {
                    return tasksFooterSummary;
                }
                long jCurrentTimeMillis = System.currentTimeMillis() + 172800000;
                SimpleDateFormat simpleDateFormat = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US);
                long j = Long.MAX_VALUE;
                int i = 0;
                while (i < jSONArrayOptJSONArray.length()) {
                    JSONObject jSONObjectOptJSONObject = jSONArrayOptJSONArray.optJSONObject(i);
                    if (jSONObjectOptJSONObject != null && !jSONObjectOptJSONObject.optBoolean("completed", false)) {
                        String strOptString = jSONObjectOptJSONObject.optString("dueDate", "");
                        if (strOptString.length() >= 16 && (date = simpleDateFormat.parse(strOptString.substring(0, 16))) != null) {
                            long time = date.getTime();
                            if (time <= jCurrentTimeMillis) {
                                tasksFooterSummary.upcoming48hCount++;
                                if ("urgent".equals(jSONObjectOptJSONObject.optString("priority", "normal"))) {
                                    tasksFooterSummary.urgentCount++;
                                }
                                if (time < j) {
                                    tasksFooterSummary.soonestTitle = jSONObjectOptJSONObject.optString("title", "");
                                    Calendar calendar = Calendar.getInstance();
                                    calendar.setTime(date);
                                    tasksFooterSummary.soonestDueShort = String.format(Locale.US, "%02d:%02d", Integer.valueOf(calendar.get(11)), Integer.valueOf(calendar.get(12)));
                                    j = time;
                                }
                            }
                        }
                    }
                    i++;
                }
            } catch (Exception unused) {
            }
        }
        return tasksFooterSummary;
    }

    public static List<String> consumePendingCompletedTaskIds(Context context) {
        ArrayList arrayList = new ArrayList();
        SharedPreferences prefs = getPrefs(context);
        try {
            JSONArray jSONArray = new JSONArray(prefs.getString(KEY_PENDING_DONE_TASKS, "[]"));
            for (int i = 0; i < jSONArray.length(); i++) {
                String strOptString = jSONArray.optString(i, "");
                if (!strOptString.isEmpty()) {
                    arrayList.add(strOptString);
                }
            }
            if (!arrayList.isEmpty()) {
                prefs.edit().putString(KEY_PENDING_DONE_TASKS, "[]").apply();
            }
        } catch (Exception unused) {
        }
        return arrayList;
    }

    public static String formatRelativeDayBadge(int i) {
        StringBuilder sb;
        String str;
        if (i == 0) {
            return "วันนี้";
        }
        if (i == 1) {
            return "พรุ่งนี้";
        }
        if (i == -1) {
            return "เมื่อวาน";
        }
        if (i > 0) {
            sb = new StringBuilder("อีก ");
            sb.append(i);
            str = " วัน";
        } else {
            sb = new StringBuilder();
            sb.append(Math.abs(i));
            str = " วันก่อน";
        }
        sb.append(str);
        return sb.toString();
    }

    private static String formatShortMinutes(int i) {
        int i2 = i / 60;
        int i3 = i % 60;
        if (i2 > 0 && i3 > 0) {
            return i2 + " ชม. " + i3 + " น.";
        }
        if (i2 > 0) {
            return i2 + " ชม.";
        }
        return i3 + " น.";
    }

    public static String formatThaiHeaderDate(Calendar calendar) {
        return THAI_DAYS_FULL[Math.max(0, Math.min(6, calendarToJsDay(calendar)))] + "ที่ " + calendar.get(5) + " " + THAI_MONTHS_SHORT[Math.max(0, Math.min(11, calendar.get(2)))];
    }

    public static List<ClassItem> getClassesForJsDay(Context context, int i) {
        int iOptInt;
        ArrayList arrayList = new ArrayList();
        String strLoadStateJson = loadStateJson(context);
        if (strLoadStateJson != null && !strLoadStateJson.isEmpty()) {
            try {
                JSONArray jSONArrayOptJSONArray = new JSONObject(strLoadStateJson).optJSONArray("classes");
                if (jSONArrayOptJSONArray == null) {
                    return arrayList;
                }
                for (int i2 = 0; i2 < jSONArrayOptJSONArray.length(); i2++) {
                    JSONObject jSONObjectOptJSONObject = jSONArrayOptJSONArray.optJSONObject(i2);
                    if (jSONObjectOptJSONObject != null && (iOptInt = jSONObjectOptJSONObject.optInt("day", -1)) == i) {
                        ClassItem classItem = new ClassItem();
                        classItem.id = jSONObjectOptJSONObject.optString("id", "c_" + i2);
                        classItem.day = iOptInt;
                        classItem.code = jSONObjectOptJSONObject.optString("code", "SUBJ").toUpperCase(Locale.US);
                        classItem.name = jSONObjectOptJSONObject.optString("name", "");
                        classItem.startTime = jSONObjectOptJSONObject.optString("startTime", "09:00");
                        classItem.endTime = jSONObjectOptJSONObject.optString("endTime", "10:30");
                        classItem.room = jSONObjectOptJSONObject.optString("room", "");
                        classItem.instructor = jSONObjectOptJSONObject.optString("instructor", "");
                        classItem.color = jSONObjectOptJSONObject.optString("color", "#06b6d4");
                        classItem.startMinutes = parseMinutes(classItem.startTime);
                        classItem.endMinutes = parseMinutes(classItem.endTime);
                        arrayList.add(classItem);
                    }
                }
                Collections.sort(arrayList, new Comparator<ClassItem>() { // from class: app.chrono.study.ChronoWidgetDataHelper.1
                    @Override // java.util.Comparator
                    public int compare(ClassItem classItem2, ClassItem classItem3) {
                        return classItem2.startMinutes != classItem3.startMinutes ? Integer.compare(classItem2.startMinutes, classItem3.startMinutes) : Integer.compare(classItem2.endMinutes, classItem3.endMinutes);
                    }
                });
            } catch (Exception unused) {
            }
        }
        return arrayList;
    }

    /* JADX WARN: Code duplicated, block: B:42:0x017c  */
    /* JADX WARN: Multi-variable type inference failed */
    /* JADX WARN: Type inference failed for: r10v1 */
    /* JADX WARN: Type inference failed for: r10v2, types: [boolean, int] */
    /* JADX WARN: Type inference failed for: r10v3 */
    public static List<TaskItem> getPendingTasksForWidget(Context context) {
        ArrayList arrayList = new ArrayList();
        String strLoadStateJson = loadStateJson(context);
        if (strLoadStateJson != null && !strLoadStateJson.isEmpty()) {
            try {
                JSONArray jSONArrayOptJSONArray = new JSONObject(strLoadStateJson).optJSONArray("tasks");
                if (jSONArrayOptJSONArray == null) {
                    return arrayList;
                }
                long jCurrentTimeMillis = System.currentTimeMillis();
                Calendar calendar = Calendar.getInstance();
                Calendar calendar2 = (Calendar) calendar.clone();
                calendar2.add(6, 1);
                SimpleDateFormat simpleDateFormat = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US);
                int i = 0;
                while (i < jSONArrayOptJSONArray.length()) {
                    JSONObject jSONObjectOptJSONObject = jSONArrayOptJSONArray.optJSONObject(i);
                    if (jSONObjectOptJSONObject != null && !jSONObjectOptJSONObject.optBoolean("completed", false)) {
                        TaskItem taskItem = new TaskItem();
                        taskItem.id = jSONObjectOptJSONObject.optString("id", "t_" + i);
                        taskItem.title = jSONObjectOptJSONObject.optString("title", "");
                        taskItem.category = jSONObjectOptJSONObject.optString("category", "assignment");
                        taskItem.courseCode = jSONObjectOptJSONObject.optString("courseCode", "").toUpperCase(Locale.US);
                        taskItem.urgent = "urgent".equals(jSONObjectOptJSONObject.optString("priority", "normal"));
                        taskItem.dueMillis = Long.MAX_VALUE;
                        taskItem.dueShort = "";
                        String strOptString = jSONObjectOptJSONObject.optString("dueDate", "");
                        if (strOptString.length() >= 16) {
                            try {
                                Date date = simpleDateFormat.parse(strOptString.substring(0, 16));
                                if (date != null) {
                                    taskItem.dueMillis = date.getTime();
                                    taskItem.overdue = taskItem.dueMillis < jCurrentTimeMillis;
                                    Calendar calendar3 = Calendar.getInstance();
                                    calendar3.setTime(date);
                                    Locale locale = Locale.US;
                                    Object[] objArr = new Object[2];
                                    try {
                                        objArr[0] = Integer.valueOf(calendar3.get(11));
                                        try {
                                            objArr[1] = Integer.valueOf(calendar3.get(12));
                                            String str = String.format(locale, "%02d:%02d", objArr);
                                            if (taskItem.overdue) {
                                                taskItem.dueShort = "เลยกำหนด • " + str;
                                            } else if (isSameDay(calendar3, calendar)) {
                                                taskItem.dueShort = "วันนี้ " + str;
                                            } else if (isSameDay(calendar3, calendar2)) {
                                                taskItem.dueShort = "พรุ่งนี้ " + str;
                                            } else {
                                                taskItem.dueShort = calendar3.get(5) + " " + THAI_MONTHS_SHORT[calendar3.get(2)] + " " + str;
                                            }
                                        } catch (Exception unused) {
                                        }
                                    } catch (Exception unused2) {
                                    }
                                }
                            } catch (Exception unused3) {
                            }
                        }
                        arrayList.add(taskItem);
                    }
                    i++;
                }
                Collections.sort(arrayList, new Comparator<TaskItem>() { // from class: app.chrono.study.ChronoWidgetDataHelper.2
                    @Override // java.util.Comparator
                    public int compare(TaskItem taskItem2, TaskItem taskItem3) {
                        return Long.compare(taskItem2.dueMillis, taskItem3.dueMillis);
                    }
                });
            } catch (Exception unused4) {
            }
        }
        return arrayList;
    }

    public static SharedPreferences getPrefs(Context context) {
        return context.getSharedPreferences(PREFS_NAME, 0);
    }

    public static int getThemeAccentColor(Context context) {
        String themeKey = getThemeKey(context);
        if ("emerald".equals(themeKey)) {
            return Color.parseColor("#34D399");
        }
        if ("violet".equals(themeKey)) {
            return Color.parseColor("#C084FC");
        }
        return "amoled".equals(themeKey) ? Color.parseColor("#7DD3FC") : Color.parseColor("#22D3EE");
    }

    public static String getThemeKey(Context context) {
        String strLoadStateJson = loadStateJson(context);
        if (strLoadStateJson != null && !strLoadStateJson.isEmpty()) {
            try {
                String strOptString = new JSONObject(strLoadStateJson).optString("theme", "cyan");
                if ("emerald".equals(strOptString) || "violet".equals(strOptString) || "amoled".equals(strOptString)) {
                    return strOptString;
                }
            } catch (Exception unused) {
            }
        }
        return "cyan";
    }

    public static String getTodayDateKey() {
        Calendar calendar = Calendar.getInstance();
        return calendar.get(1) + "-" + calendar.get(2) + "-" + calendar.get(5);
    }

    public static int getWidgetBgResId(Context context) {
        String themeKey = getThemeKey(context);
        if ("emerald".equals(themeKey)) {
            return R.drawable.widget_bg_emerald;
        }
        if ("violet".equals(themeKey)) {
            return R.drawable.widget_bg_violet;
        }
        return "amoled".equals(themeKey) ? R.drawable.widget_bg_amoled : R.drawable.widget_bg;
    }

    public static int getWidgetDayOffset(Context context, int i) {
        SharedPreferences prefs = getPrefs(context);
        if (!getTodayDateKey().equals(prefs.getString(KEY_OFFSET_DATE_PREFIX + i, ""))) {
            return 0;
        }
        return prefs.getInt(KEY_OFFSET_PREFIX + i, 0);
    }

    private static boolean isSameDay(Calendar calendar, Calendar calendar2) {
        return calendar.get(1) == calendar2.get(1) && calendar.get(6) == calendar2.get(6);
    }

    public static String loadStateJson(Context context) {
        return getPrefs(context).getString(KEY_STATE_JSON, "");
    }

    public static boolean markTaskCompletedFromWidget(Context context, String str) {
        if (str == null || str.isEmpty()) {
            return false;
        }
        SharedPreferences prefs = getPrefs(context);
        boolean updated = false;
        try {
            String string = prefs.getString(KEY_STATE_JSON, "");
            if (string != null && !string.isEmpty()) {
                JSONObject jSONObject = new JSONObject(string);
                JSONArray tasks = jSONObject.optJSONArray("tasks");
                if (tasks != null) {
                    for (int i = 0; i < tasks.length(); i++) {
                        JSONObject item = tasks.optJSONObject(i);
                        if (item != null && str.equals(item.optString("id"))) {
                            item.put("completed", true);
                            updated = true;
                            break;
                        }
                    }
                    if (updated) {
                        prefs.edit().putString(KEY_STATE_JSON, jSONObject.toString()).apply();
                    }
                }
            }
            JSONArray pending = new JSONArray(prefs.getString(KEY_PENDING_DONE_TASKS, "[]"));
            for (int i2 = 0; i2 < pending.length(); i2++) {
                if (str.equals(pending.optString(i2))) {
                    return updated;
                }
            }
            pending.put(str);
            prefs.edit().putString(KEY_PENDING_DONE_TASKS, pending.toString()).apply();
            return updated;
        } catch (Exception unused) {
            return updated;
        }
    }

    public static int parseColorSafe(String str, String str2) {
        if (str != null) {
            try {
                if (str.startsWith("#")) {
                    return Color.parseColor(str);
                }
            } catch (Exception unused) {
            }
        }
        return Color.parseColor(str2);
    }

    public static int parseMinutes(String str) {
        if (str != null && !str.isEmpty()) {
            String[] strArrSplit = str.trim().split(":");
            try {
                return (Math.max(0, Math.min(23, strArrSplit.length > 0 ? Integer.parseInt(strArrSplit[0]) : 0)) * 60) + Math.max(0, Math.min(59, strArrSplit.length > 1 ? Integer.parseInt(strArrSplit[1]) : 0));
            } catch (NumberFormatException unused) {
            }
        }
        return 0;
    }

    public static void resetWidgetDayOffset(Context context, int i) {
        setWidgetDayOffset(context, i, 0);
    }

    public static void saveStateJson(Context context, String str) {
        getPrefs(context).edit().putString(KEY_STATE_JSON, str).apply();
    }

    public static void setWidgetDayOffset(Context context, int i, int i2) {
        int iMax = Math.max(-7, Math.min(7, i2));
        getPrefs(context).edit().putInt(KEY_OFFSET_PREFIX + i, iMax).putString(KEY_OFFSET_DATE_PREFIX + i, getTodayDateKey()).apply();
    }
}
