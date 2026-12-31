package app.chrono.study;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Rect;
import android.graphics.RectF;
import android.graphics.Shader;
import android.os.Build;
import android.widget.RemoteViews;
import java.io.File;
import java.io.FileOutputStream;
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
    public static final String HERO_SCENE_FILE = "widget_hero_scene.png";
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
        public long targetMillis = 0L;
        public int mode = 3;
        public String statusPill = "✓ วันว่าง";
        public String heroStatusLabel = "ไม่มีคาบเรียนวันนี้";
        public String countdownPrefix = "";
        public String dayLabel = "";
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
                nextClassInfo.heroStatusLabel = "กำลังเรียนอยู่ตอนนี้";
                nextClassInfo.countdownPrefix = "เหลือ";
                nextClassInfo.code = classItem.code;
                nextClassInfo.name = classItem.name;
                nextClassInfo.countdown = "เหลือ " + formatShortMinutes(iMax3);
                nextClassInfo.timeRange = classItem.startTime + " – " + classItem.endTime;
                nextClassInfo.room = classItem.room;
                nextClassInfo.color = classItem.color;
                nextClassInfo.progressPercent = Math.max(2, Math.min(100, (iMax2 * 100) / iMax));
                Calendar calendar2 = (Calendar) calendar.clone();
                calendar2.set(11, classItem.endMinutes / 60);
                calendar2.set(12, classItem.endMinutes % 60);
                calendar2.set(13, 0);
                calendar2.set(14, 0);
                nextClassInfo.targetMillis = calendar2.getTimeInMillis();
                nextClassInfo.nextRefreshMillis = Math.min(calendar2.getTimeInMillis() + 2000L, jCurrentTimeMillis + 300000);
                return nextClassInfo;
            }
        }
        for (ClassItem classItem2 : classesForJsDay) {
            if (i < classItem2.startMinutes) {
                int iMax4 = Math.max(1, classItem2.startMinutes - i);
                nextClassInfo.mode = 1;
                nextClassInfo.statusPill = "◷ คาบถัดไปวันนี้";
                nextClassInfo.heroStatusLabel = "คาบถัดไปวันนี้";
                nextClassInfo.countdownPrefix = "เริ่มใน";
                nextClassInfo.code = classItem2.code;
                nextClassInfo.name = classItem2.name;
                nextClassInfo.countdown = "เริ่มใน " + formatShortMinutes(iMax4);
                nextClassInfo.timeRange = classItem2.startTime + " – " + classItem2.endTime;
                nextClassInfo.room = classItem2.room;
                nextClassInfo.color = classItem2.color;
                Calendar calendar3 = (Calendar) calendar.clone();
                calendar3.set(11, classItem2.startMinutes / 60);
                calendar3.set(12, classItem2.startMinutes % 60);
                calendar3.set(13, 0);
                calendar3.set(14, 0);
                nextClassInfo.targetMillis = calendar3.getTimeInMillis();
                nextClassInfo.nextRefreshMillis = Math.min(calendar3.getTimeInMillis() + 2000L, jCurrentTimeMillis + (iMax4 <= 60 ? 300000L : 900000L));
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
                nextClassInfo.heroStatusLabel = classesForJsDay.isEmpty() ? "ไม่มีคาบเรียนวันนี้" : "จบทุกคาบวันนี้แล้ว";
                nextClassInfo.dayLabel = i2 == 1 ? "พรุ่งนี้" : THAI_DAYS_FULL[i3];
                nextClassInfo.countdownPrefix = "";
                nextClassInfo.code = classItem3.code;
                nextClassInfo.name = classItem3.name;
                nextClassInfo.countdown = str + " " + classItem3.startTime;
                nextClassInfo.timeRange = classItem3.startTime + " – " + classItem3.endTime;
                nextClassInfo.room = classItem3.room;
                nextClassInfo.color = classItem3.color;
                return nextClassInfo;
            }
            i2++;
        }
        nextClassInfo.heroStatusLabel = "ไม่มีคาบเรียนวันนี้";
        nextClassInfo.name = "พักผ่อนได้เต็มที่";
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

    public static class WidgetTheme {
        public boolean dark = true;
        public int bg = Color.parseColor("#071116");
        public int paper = Color.parseColor("#0E202A");
        public int ink = Color.parseColor("#EDFAFF");
        public int muted = Color.parseColor("#AEC9D5");
        public int accent = Color.parseColor("#4ADCF0");
        public int button = Color.parseColor("#007487");
        public String widgetStyle = "solid";
        public String heroWidgetStyle = "card";
        public int veil = Color.parseColor("#101B40");
        public int skyink = Color.parseColor("#FFFFFF");
        public int skyaccent = Color.parseColor("#F0F5FF");
        public int statusBg = Color.argb(0x88, 0x09, 0x0D, 0x29);
        public int flag = Color.parseColor("#FBBF24");
        public int rootArgb = Color.parseColor("#F50E202A");

        public int rowBgRes() {
            return dark ? R.drawable.widget_row_bg : R.drawable.widget_row_bg_light;
        }

        public int rowLiveBgRes() {
            return dark ? R.drawable.widget_row_live_bg : R.drawable.widget_row_live_bg_light;
        }

        public int headerBtnBgRes() {
            return dark ? R.drawable.widget_header_btn_bg : R.drawable.widget_header_btn_bg_light;
        }

        public int footerBgRes() {
            return dark ? R.drawable.widget_footer_bg : R.drawable.widget_footer_bg_light;
        }

        public int checkboxBgRes() {
            return dark ? R.drawable.widget_checkbox_bg : R.drawable.widget_checkbox_bg_light;
        }
    }

    public static class ExamCountdownInfo {
        public boolean hasExam = false;
        public int upcomingCount = 0;
        public String title = "";
        public String courseCode = "";
        public String typeLabel = "วันสอบ";
        public String dateShort = "";
        public String room = "";
        public String seat = "";
        public String countNum = "—";
        public String countUnit = "วัน";
        public int urgency = 0; // 0 normal, 1 soon (<=7d), 2 urgent (<=3d)
        public int daysRemaining = 999;
        public long nextRefreshMillis = System.currentTimeMillis() + 3600000L;
    }

    public static WidgetTheme getWidgetTheme(Context context) {
        WidgetTheme t = new WidgetTheme();
        String json = loadStateJson(context);
        if (json != null && !json.isEmpty()) {
            try {
                JSONObject root = new JSONObject(json);
                JSONObject wt = root.optJSONObject("widgetTheme");
                if (wt != null) {
                    t.dark = wt.optBoolean("dark", true);
                    t.bg = parseColorSafe(wt.optString("bg", ""), t.dark ? "#071116" : "#F5F8FD");
                    t.paper = parseColorSafe(wt.optString("paper", ""), t.dark ? "#0E202A" : "#FFFFFF");
                    t.ink = parseColorSafe(wt.optString("ink", ""), t.dark ? "#EDFAFF" : "#17274A");
                    t.muted = parseColorSafe(wt.optString("muted", ""), t.dark ? "#AEC9D5" : "#526482");
                    t.accent = parseColorSafe(wt.optString("accent", ""), t.dark ? "#4ADCF0" : "#006580");
                    t.button = parseColorSafe(wt.optString("button", ""), "#007487");
                    t.veil = parseCssHexColorSafe(wt.optString("veil", ""), t.dark ? "#101B40" : "#FFEBCE");
                    t.skyink = parseCssHexColorSafe(wt.optString("skyink", ""), t.dark ? "#FFFFFF" : "#17274A");
                    t.skyaccent = parseCssHexColorSafe(wt.optString("skyaccent", ""), t.dark ? "#F0F5FF" : "#006580");
                    t.statusBg = parseCssHexColorSafe(wt.optString("statusBg", ""), t.dark ? "#090D2988" : "#FFFFFFCF");
                    t.flag = parseCssHexColorSafe(wt.optString("flag", ""), t.dark ? "#8DF7DE" : "#007487");
                    String st = wt.optString("widgetStyle", "solid");
                    if ("frosted".equals(st) || "glass".equals(st)) {
                        t.widgetStyle = st;
                    } else {
                        t.widgetStyle = "solid";
                    }
                    String hst = wt.optString("heroWidgetStyle", "card");
                    if ("frosted".equals(hst) || "full".equals(hst)) {
                        t.heroWidgetStyle = hst;
                    } else {
                        t.heroWidgetStyle = "card";
                    }
                } else {
                    String legacy = root.optString("theme", "cyan");
                    if ("emerald".equals(legacy)) {
                        t.paper = Color.parseColor("#10271F");
                        t.veil = Color.parseColor("#0D231C");
                        t.accent = Color.parseColor("#52E8AC");
                    } else if ("violet".equals(legacy)) {
                        t.paper = Color.parseColor("#20192F");
                        t.veil = Color.parseColor("#1D1631");
                        t.accent = Color.parseColor("#D19AFF");
                    } else if ("amoled".equals(legacy) || "black".equals(legacy)) {
                        t.paper = Color.parseColor("#0B0C10");
                        t.veil = Color.parseColor("#0E1320");
                        t.accent = Color.parseColor("#77DCF9");
                    }
                }
            } catch (Exception unused) {
            }
        }
        int alpha = "glass".equals(t.widgetStyle) ? 0xA3 : ("frosted".equals(t.widgetStyle) ? 0xCC : 0xF5);
        t.rootArgb = Color.argb(alpha, Color.red(t.paper), Color.green(t.paper), Color.blue(t.paper));
        return t;
    }

    public static void applyWidgetSurface(Context context, RemoteViews rv, int rootViewId, WidgetTheme theme) {
        boolean isTranslucent = !"solid".equals(theme.widgetStyle);
        if (Build.VERSION.SDK_INT >= 31) {
            rv.setInt(rootViewId, "setBackgroundResource", isTranslucent ? R.drawable.widget_surface_glass : R.drawable.widget_surface_solid);
            rv.setColorStateList(rootViewId, "setBackgroundTintList", ColorStateList.valueOf(theme.rootArgb));
            return;
        }
        if (!theme.dark) {
            rv.setInt(rootViewId, "setBackgroundResource", isTranslucent ? R.drawable.widget_bg_light_glass : R.drawable.widget_bg_light);
        } else if (isTranslucent) {
            rv.setInt(rootViewId, "setBackgroundResource", R.drawable.widget_bg_dark_glass);
        } else {
            rv.setInt(rootViewId, "setBackgroundResource", getWidgetBgResId(context));
        }
    }

    public static ExamCountdownInfo computeNextExamInfo(Context context) {
        ExamCountdownInfo info = new ExamCountdownInfo();
        long now = System.currentTimeMillis();
        info.nextRefreshMillis = now + 3600000L;
        String json = loadStateJson(context);
        if (json == null || json.isEmpty()) return info;
        try {
            JSONObject root = new JSONObject(json);
            JSONArray exams = root.optJSONArray("exams");
            if (exams == null || exams.length() == 0) return info;

            SimpleDateFormat fmtLocal = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US);
            SimpleDateFormat fmtIso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US);

            long bestDiff = Long.MAX_VALUE;
            JSONObject bestExam = null;
            Date bestDate = null;
            int count = 0;

            for (int i = 0; i < exams.length(); i++) {
                JSONObject ex = exams.optJSONObject(i);
                if (ex == null) continue;
                String dtStr = ex.optString("dateTime", "").trim();
                if (dtStr.isEmpty()) continue;
                Date d = null;
                try {
                    String clean = dtStr.length() >= 16 ? dtStr.substring(0, 16) : dtStr;
                    d = fmtLocal.parse(clean);
                } catch (Exception e1) {
                    try {
                        d = fmtIso.parse(dtStr);
                    } catch (Exception ignored) {
                    }
                }
                if (d == null) continue;
                long diff = d.getTime() - now;
                if (diff <= 0) continue;
                count++;
                if (diff < bestDiff) {
                    bestDiff = diff;
                    bestExam = ex;
                    bestDate = d;
                }
            }

            if (bestExam != null && bestDate != null) {
                info.hasExam = true;
                info.upcomingCount = count;
                info.title = bestExam.optString("title", "สอบวิชา").trim();
                info.courseCode = bestExam.optString("courseCode", "").trim();
                info.room = bestExam.optString("room", "").trim();
                info.seat = bestExam.optString("seat", "").trim();
                String et = bestExam.optString("examType", "final");
                if ("midterm".equals(et)) info.typeLabel = "สอบกลางภาค";
                else if ("quiz".equals(et)) info.typeLabel = "สอบย่อย/ควิซ";
                else info.typeLabel = "สอบปลายภาค";

                long days = bestDiff / 86400000L;
                long hours = (bestDiff % 86400000L) / 3600000L;
                long mins = Math.max(1L, (bestDiff % 3600000L) / 60000L);
                info.daysRemaining = (int) Math.min(999L, days);

                if (days >= 1) {
                    info.countNum = String.valueOf(days);
                    info.countUnit = hours > 0 ? ("วัน " + hours + " ชม.") : "วัน";
                    info.urgency = days <= 3 ? 2 : (days <= 7 ? 1 : 0);
                    info.nextRefreshMillis = now + 3600000L;
                } else if (hours >= 1) {
                    info.countNum = String.valueOf(hours);
                    info.countUnit = "ชม. " + mins + " น.";
                    info.urgency = 2;
                    info.nextRefreshMillis = now + 900000L;
                } else {
                    info.countNum = String.valueOf(mins);
                    info.countUnit = "นาที";
                    info.urgency = 2;
                    info.nextRefreshMillis = now + 300000L;
                }

                Calendar c = Calendar.getInstance();
                c.setTime(bestDate);
                info.dateShort = String.format(
                    Locale.US,
                    "%d %s • %02d:%02d",
                    c.get(Calendar.DAY_OF_MONTH),
                    THAI_MONTHS_SHORT[c.get(Calendar.MONTH)],
                    c.get(Calendar.HOUR_OF_DAY),
                    c.get(Calendar.MINUTE)
                );
            }
        } catch (Exception unused) {
        }
        return info;
    }

    public static int getThemeAccentColor(Context context) {
        return getWidgetTheme(context).accent;
    }

    public static String getThemeKey(Context context) {
        String strLoadStateJson = loadStateJson(context);
        if (strLoadStateJson != null && !strLoadStateJson.isEmpty()) {
            try {
                String strOptString = new JSONObject(strLoadStateJson).optString("theme", "cyan");
                if ("emerald".equals(strOptString) || "violet".equals(strOptString) || "amoled".equals(strOptString) || "black".equals(strOptString)) {
                    return "black".equals(strOptString) ? "amoled" : strOptString;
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

    public static int parseCssHexColorSafe(String str, String fallback) {
        if (str != null) {
            String s = str.trim();
            try {
                if (s.startsWith("#")) {
                    String hex = s.substring(1);
                    if (hex.length() == 8) {
                        int r = Integer.parseInt(hex.substring(0, 2), 16);
                        int g = Integer.parseInt(hex.substring(2, 4), 16);
                        int b = Integer.parseInt(hex.substring(4, 6), 16);
                        int a = Integer.parseInt(hex.substring(6, 8), 16);
                        return Color.argb(a, r, g, b);
                    }
                    if (hex.length() == 6) {
                        return Color.parseColor(s);
                    }
                }
                if (s.startsWith("rgb")) {
                    int open = s.indexOf('(');
                    int close = s.indexOf(')');
                    if (open >= 0 && close > open) {
                        String[] parts = s.substring(open + 1, close).split(",");
                        if (parts.length >= 3) {
                            int r = Math.max(0, Math.min(255, Integer.parseInt(parts[0].trim())));
                            int g = Math.max(0, Math.min(255, Integer.parseInt(parts[1].trim())));
                            int b = Math.max(0, Math.min(255, Integer.parseInt(parts[2].trim())));
                            int a = 255;
                            if (parts.length >= 4) {
                                float af = Float.parseFloat(parts[3].trim());
                                a = Math.max(0, Math.min(255, Math.round(af * 255f)));
                            }
                            return Color.argb(a, r, g, b);
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }
        return parseCssHexColorSafeFallback(fallback);
    }

    private static int parseCssHexColorSafeFallback(String fallback) {
        if (fallback != null && fallback.startsWith("#") && fallback.length() == 9) {
            int r = Integer.parseInt(fallback.substring(1, 3), 16);
            int g = Integer.parseInt(fallback.substring(3, 5), 16);
            int b = Integer.parseInt(fallback.substring(5, 7), 16);
            int a = Integer.parseInt(fallback.substring(7, 9), 16);
            return Color.argb(a, r, g, b);
        }
        return parseColorSafe(fallback, "#101B40");
    }

    public static final String HERO_SCHEDULE_SCENE_FILE = "widget_hero_schedule_scene.png";
    public static final String KEY_LAST_PINNED_TYPE = "last_pinned_widget_type";
    public static final String KEY_LAST_PINNED_TS = "last_pinned_widget_ts";

    public static void recordLastPinnedWidget(Context context, String widgetType) {
        if (context == null || widgetType == null) return;
        getPrefs(context).edit()
            .putString(KEY_LAST_PINNED_TYPE, widgetType)
            .putLong(KEY_LAST_PINNED_TS, System.currentTimeMillis())
            .apply();
    }

    public static String consumeLastPinnedWidget(Context context) {
        if (context == null) return "";
        SharedPreferences prefs = getPrefs(context);
        String type = prefs.getString(KEY_LAST_PINNED_TYPE, "");
        long ts = prefs.getLong(KEY_LAST_PINNED_TS, 0L);
        if (type != null && !type.isEmpty()) {
            prefs.edit().remove(KEY_LAST_PINNED_TYPE).remove(KEY_LAST_PINNED_TS).apply();
            if (System.currentTimeMillis() - ts <= 60000L) {
                return type;
            }
        }
        return "";
    }

    public static boolean saveHeroScenePng(Context context, byte[] pngBytes) {
        return saveHeroScenePng(context, "both", pngBytes);
    }

    public static boolean saveHeroScenePng(Context context, String slot, byte[] pngBytes) {
        if (context == null || pngBytes == null || pngBytes.length < 100) return false;
        String fileName = "hero_schedule".equals(slot) ? HERO_SCHEDULE_SCENE_FILE : HERO_SCENE_FILE;
        File target = new File(context.getFilesDir(), fileName);
        File tmp = new File(context.getFilesDir(), fileName + ".tmp");
        try {
            FileOutputStream fos = new FileOutputStream(tmp);
            try {
                fos.write(pngBytes);
                fos.flush();
            } finally {
                fos.close();
            }
            if (target.exists()) target.delete();
            boolean ok = tmp.renameTo(target);
            if (ok && "both".equals(slot)) {
                File sched = new File(context.getFilesDir(), HERO_SCHEDULE_SCENE_FILE);
                if (sched.exists()) sched.delete();
            }
            return ok;
        } catch (Exception ignored) {
            if (tmp.exists()) tmp.delete();
            return false;
        }
    }

    public static Bitmap loadHeroSceneBitmap(Context context) {
        return loadHeroSceneBitmap(context, "hero");
    }

    public static Bitmap loadHeroSceneBitmap(Context context, String slot) {
        BitmapFactory.Options opts = new BitmapFactory.Options();
        opts.inPreferredConfig = Bitmap.Config.ARGB_8888;
        if ("hero_schedule".equals(slot)) {
            try {
                File sched = new File(context.getFilesDir(), HERO_SCHEDULE_SCENE_FILE);
                if (sched.exists() && sched.length() > 100) {
                    Bitmap bm = BitmapFactory.decodeFile(sched.getAbsolutePath(), opts);
                    if (bm != null) return bm;
                }
            } catch (Exception ignored) {
            }
        }
        try {
            File f = new File(context.getFilesDir(), HERO_SCENE_FILE);
            if (f.exists() && f.length() > 100) {
                Bitmap bm = BitmapFactory.decodeFile(f.getAbsolutePath(), opts);
                if (bm != null) return bm;
            }
        } catch (Exception ignored) {
        }
        try {
            return BitmapFactory.decodeResource(context.getResources(), R.drawable.widget_hero_default);
        } catch (Exception ignored) {
            return null;
        }
    }

    public static Bitmap composeHeroCardBitmap(Context context, int outW, int outH, float cornerRadiusPx, WidgetTheme theme) {
        return composeHeroCardBitmap(context, "hero", outW, outH, cornerRadiusPx, theme);
    }

    public static Bitmap composeHeroCardBitmap(Context context, String slot, int outW, int outH, float cornerRadiusPx, WidgetTheme theme) {
        Bitmap out = Bitmap.createBitmap(outW, outH, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(out);
        RectF bounds = new RectF(0f, 0f, outW, outH);
        Path clip = new Path();
        clip.addRoundRect(bounds, cornerRadiusPx, cornerRadiusPx, Path.Direction.CW);
        canvas.save();
        canvas.clipPath(clip);

        int vr = Color.red(theme.veil);
        int vg = Color.green(theme.veil);
        int vb = Color.blue(theme.veil);
        String style = theme.heroWidgetStyle != null ? theme.heroWidgetStyle : "card";

        // Base fill for 'card' (matches in-app hero) or slightly translucent for frosted/full
        if ("frosted".equals(style)) {
            canvas.drawColor(Color.argb(0xD8, vr, vg, vb));
        } else {
            canvas.drawColor(Color.argb(0xFF, vr, vg, vb));
        }

        // Draw right-aligned scene artwork (xMaxYMax slice)
        Bitmap scene = loadHeroSceneBitmap(context, slot);
        if (scene != null && scene.getWidth() > 0 && scene.getHeight() > 0) {
            float scale = Math.max((float) outW / scene.getWidth(), (float) outH / scene.getHeight());
            float drawW = scene.getWidth() * scale;
            float drawH = scene.getHeight() * scale;
            float left = outW - drawW;
            float top = outH - drawH;
            Rect src = new Rect(0, 0, scene.getWidth(), scene.getHeight());
            RectF dst = new RectF(left, top, left + drawW, top + drawH);
            Paint imgPaint = new Paint(Paint.ANTI_ALIAS_FLAG | Paint.FILTER_BITMAP_FLAG);
            canvas.drawBitmap(scene, src, dst, imgPaint);
            scene.recycle();
        }

        // Directional scrim overlay matching the selected Hero Widget Style
        Paint scrim = new Paint(Paint.ANTI_ALIAS_FLAG);
        if ("full".equals(style)) {
            scrim.setShader(new LinearGradient(
                0f, 0f, outW, 0f,
                new int[] {
                    Color.argb(0x90, vr, vg, vb),
                    Color.argb(0x52, vr, vg, vb),
                    Color.argb(0x18, vr, vg, vb),
                    Color.argb(0x00, vr, vg, vb)
                },
                new float[] { 0f, 0.34f, 0.60f, 0.78f },
                Shader.TileMode.CLAMP
            ));
        } else if ("frosted".equals(style)) {
            scrim.setShader(new LinearGradient(
                0f, 0f, outW, 0f,
                new int[] {
                    Color.argb(0xD2, vr, vg, vb),
                    Color.argb(0xC2, vr, vg, vb),
                    Color.argb(0x58, vr, vg, vb),
                    Color.argb(0x00, vr, vg, vb)
                },
                new float[] { 0f, 0.38f, 0.58f, 0.76f },
                Shader.TileMode.CLAMP
            ));
        } else {
            // Default 'card': pixel-accurate match to Chrono's in-app .v20-hero mask!
            scrim.setShader(new LinearGradient(
                0f, 0f, outW, 0f,
                new int[] {
                    Color.argb(0xFF, vr, vg, vb),
                    Color.argb(0xFF, vr, vg, vb),
                    Color.argb(0x94, vr, vg, vb),
                    Color.argb(0x00, vr, vg, vb)
                },
                new float[] { 0f, 0.40f, 0.58f, 0.74f },
                Shader.TileMode.CLAMP
            ));
        }
        canvas.drawRect(bounds, scrim);
        canvas.restore();

        // Crisp subtle perimeter border matching in-app card
        Paint border = new Paint(Paint.ANTI_ALIAS_FLAG);
        border.setStyle(Paint.Style.STROKE);
        border.setStrokeWidth(Math.max(1.5f, outH * 0.008f));
        border.setColor(Color.argb(0x3D, Color.red(theme.skyaccent), Color.green(theme.skyaccent), Color.blue(theme.skyaccent)));
        float half = border.getStrokeWidth() / 2f;
        canvas.drawRoundRect(new RectF(half, half, outW - half, outH - half), cornerRadiusPx - half, cornerRadiusPx - half, border);
        return out;
    }

    public static void setWidgetDayOffset(Context context, int i, int i2) {
        int iMax = Math.max(-7, Math.min(7, i2));
        getPrefs(context).edit().putInt(KEY_OFFSET_PREFIX + i, iMax).putString(KEY_OFFSET_DATE_PREFIX + i, getTodayDateKey()).apply();
    }
}
