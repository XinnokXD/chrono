package app.chrono.study;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.view.accessibility.AccessibilityEventCompat;

public class ChronoExamWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_EXAM_REFRESH = "app.chrono.study.widget.EXAM_REFRESH";
    public static final String ACTION_EXAM_TICK = "app.chrono.study.widget.EXAM_TICK";

    private static void cancelAutoTick(Context context) {
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (alarmManager == null) return;
            Intent intent = new Intent(context, (Class<?>) ChronoExamWidgetProvider.class);
            intent.setAction(ACTION_EXAM_TICK);
            int flags = (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 536870912;
            PendingIntent pi = PendingIntent.getBroadcast(context, 77704, intent, flags);
            if (pi != null) alarmManager.cancel(pi);
        } catch (Exception unused) {
        }
    }

    private static void scheduleNextTick(Context context) {
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (alarmManager == null) return;
            ChronoWidgetDataHelper.ExamCountdownInfo info = ChronoWidgetDataHelper.computeNextExamInfo(context);
            long triggerAt = Math.max(System.currentTimeMillis() + 300000L, info.nextRefreshMillis);
            Intent intent = new Intent(context, (Class<?>) ChronoExamWidgetProvider.class);
            intent.setAction(ACTION_EXAM_TICK);
            int flags = (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 134217728;
            PendingIntent pi = PendingIntent.getBroadcast(context, 77704, intent, flags);
            if (Build.VERSION.SDK_INT >= 23) {
                alarmManager.setAndAllowWhileIdle(1, triggerAt, pi);
            } else {
                alarmManager.set(1, triggerAt, pi);
            }
        } catch (Exception unused) {
        }
    }

    public static int updateAllWidgets(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(context, (Class<?>) ChronoExamWidgetProvider.class));
        if (ids == null || ids.length <= 0) return 0;
        for (int id : ids) {
            updateSingleWidget(context, mgr, id);
        }
        scheduleNextTick(context);
        return ids.length;
    }

    public static void updateSingleWidget(Context context, AppWidgetManager mgr, int appWidgetId) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_exam);
        ChronoWidgetDataHelper.WidgetTheme theme = ChronoWidgetDataHelper.getWidgetTheme(context);
        ChronoWidgetDataHelper.applyWidgetSurface(context, rv, R.id.exam_root, theme);

        rv.setInt(R.id.exam_btn_refresh, "setBackgroundResource", theme.headerBtnBgRes());
        rv.setTextColor(R.id.exam_btn_refresh, theme.muted);
        rv.setInt(R.id.exam_footer, "setBackgroundResource", theme.footerBgRes());

        ChronoWidgetDataHelper.ExamCountdownInfo exam = ChronoWidgetDataHelper.computeNextExamInfo(context);
        int urgentColor = theme.dark ? Color.parseColor("#FB7185") : Color.parseColor("#BE123C");
        int soonColor = theme.dark ? Color.parseColor("#FBBF24") : Color.parseColor("#B45309");

        if (exam.hasExam) {
            int heroColor = exam.urgency == 2 ? urgentColor : (exam.urgency == 1 ? soonColor : theme.accent);
            rv.setTextViewText(R.id.exam_type_pill, "📝 " + exam.typeLabel);
            rv.setTextColor(R.id.exam_type_pill, heroColor);
            rv.setTextViewText(R.id.exam_days_num, exam.countNum);
            rv.setTextColor(R.id.exam_days_num, heroColor);
            rv.setTextViewText(R.id.exam_days_unit, exam.countUnit);
            rv.setTextColor(R.id.exam_days_unit, theme.muted);

            if (exam.courseCode != null && !exam.courseCode.isEmpty()) {
                rv.setViewVisibility(R.id.exam_course_code, 0);
                rv.setTextViewText(R.id.exam_course_code, exam.courseCode);
                rv.setTextColor(R.id.exam_course_code, theme.accent);
            } else {
                rv.setViewVisibility(R.id.exam_course_code, 8);
            }

            rv.setTextViewText(R.id.exam_title, exam.title);
            rv.setTextColor(R.id.exam_title, theme.ink);
            rv.setTextViewText(R.id.exam_datetime, exam.dateShort);
            rv.setTextColor(R.id.exam_datetime, theme.ink);

            String meta = "";
            if (exam.room != null && !exam.room.isEmpty()) {
                meta = exam.room;
                if (exam.seat != null && !exam.seat.isEmpty()) meta += " • " + exam.seat;
            } else if (exam.upcomingCount > 1) {
                meta = "+อีก " + (exam.upcomingCount - 1);
            }
            rv.setTextViewText(R.id.exam_meta, meta);
            rv.setTextColor(R.id.exam_meta, theme.muted);
        } else {
            rv.setTextViewText(R.id.exam_type_pill, "📝 นับถอยหลังสอบ");
            rv.setTextColor(R.id.exam_type_pill, theme.accent);
            rv.setTextViewText(R.id.exam_days_num, "—");
            rv.setTextColor(R.id.exam_days_num, theme.accent);
            rv.setTextViewText(R.id.exam_days_unit, "วัน");
            rv.setTextColor(R.id.exam_days_unit, theme.muted);
            rv.setViewVisibility(R.id.exam_course_code, 8);
            rv.setTextViewText(R.id.exam_title, "ยังไม่มีกำหนดการสอบ");
            rv.setTextColor(R.id.exam_title, theme.ink);
            rv.setTextViewText(R.id.exam_datetime, "+ แตะเพื่อเพิ่มวันสอบ");
            rv.setTextColor(R.id.exam_datetime, theme.accent);
            rv.setTextViewText(R.id.exam_meta, "");
        }

        int piFlags = 134217728 | (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0);
        int baseReq = appWidgetId * 100;

        Intent refreshIntent = new Intent(context, (Class<?>) ChronoExamWidgetProvider.class);
        refreshIntent.setAction(ACTION_EXAM_REFRESH);
        rv.setOnClickPendingIntent(R.id.exam_btn_refresh, PendingIntent.getBroadcast(context, baseReq + 71, refreshIntent, piFlags));

        Intent openIntent = new Intent(context, (Class<?>) MainActivity.class);
        openIntent.setFlags(335544320);
        openIntent.putExtra("open_tab", "focus");
        PendingIntent openPi = PendingIntent.getActivity(context, baseReq + 72, openIntent, piFlags);
        rv.setOnClickPendingIntent(R.id.exam_root, openPi);
        rv.setOnClickPendingIntent(R.id.exam_body, openPi);
        rv.setOnClickPendingIntent(R.id.exam_footer, openPi);

        mgr.updateAppWidget(appWidgetId, rv);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelAutoTick(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        if (ACTION_EXAM_REFRESH.equals(action)
                || ACTION_EXAM_TICK.equals(action)
                || "android.intent.action.DATE_CHANGED".equals(action)
                || "android.intent.action.TIME_SET".equals(action)
                || "android.intent.action.TIMEZONE_CHANGED".equals(action)
                || "android.intent.action.BOOT_COMPLETED".equals(action)) {
            updateAllWidgets(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateSingleWidget(context, mgr, id);
        }
        scheduleNextTick(context);
    }
}
