package app.chrono.study;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.view.accessibility.AccessibilityEventCompat;
import java.util.Calendar;
import java.util.List;

public class ChronoHeroScheduleWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_HS_AUTO_TICK = "app.chrono.study.widget.HS_AUTO_TICK";
    public static final String ACTION_HS_NEXT_DAY = "app.chrono.study.widget.HS_NEXT_DAY";
    public static final String ACTION_HS_PREV_DAY = "app.chrono.study.widget.HS_PREV_DAY";
    public static final String ACTION_HS_REFRESH = "app.chrono.study.widget.HS_REFRESH";
    public static final String ACTION_HS_TODAY = "app.chrono.study.widget.HS_TODAY";

    private static PendingIntent buildActionPI(Context context, String action, int appWidgetId, int reqOffset) {
        Intent intent = new Intent(context, ChronoHeroScheduleWidgetProvider.class);
        intent.setAction(action);
        intent.putExtra("appWidgetId", appWidgetId);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0);
        return PendingIntent.getBroadcast(context, (appWidgetId * 100) + reqOffset, intent, flags);
    }

    private static PendingIntent buildLaunchAppPI(Context context, int appWidgetId, String tab, int reqOffset) {
        Intent intent = new Intent(context, MainActivity.class);
        intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        intent.putExtra("open_tab", tab);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0);
        return PendingIntent.getActivity(context, (appWidgetId * 100) + reqOffset, intent, flags);
    }

    private static void cancelAutoUpdate(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (am == null) return;
            Intent intent = new Intent(context, ChronoHeroScheduleWidgetProvider.class);
            intent.setAction(ACTION_HS_AUTO_TICK);
            int flags = PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0);
            PendingIntent pi = PendingIntent.getBroadcast(context, 77706, intent, flags);
            if (pi != null) am.cancel(pi);
        } catch (Exception ignored) {
        }
    }

    private static void scheduleNextBoundaryUpdate(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (am == null) return;
            ChronoWidgetDataHelper.StatusSummary status = ChronoWidgetDataHelper.computeTodayStatus(context);
            long now = System.currentTimeMillis();
            long triggerAt = Math.max(now + 60000L, Math.min(status.nextTransitionMillis, now + 900000L));
            Intent intent = new Intent(context, ChronoHeroScheduleWidgetProvider.class);
            intent.setAction(ACTION_HS_AUTO_TICK);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0);
            PendingIntent pi = PendingIntent.getBroadcast(context, 77706, intent, flags);
            if (Build.VERSION.SDK_INT >= 23) {
                am.setAndAllowWhileIdle(AlarmManager.RTC, triggerAt, pi);
            } else {
                am.set(AlarmManager.RTC, triggerAt, pi);
            }
        } catch (Exception ignored) {
        }
    }

    public static int updateAllWidgets(Context context) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(context, ChronoHeroScheduleWidgetProvider.class));
        if (ids == null || ids.length <= 0) return 0;
        for (int id : ids) {
            updateSingleWidget(context, mgr, id);
        }
        scheduleNextBoundaryUpdate(context);
        return ids.length;
    }

    public static void updateSingleWidget(Context context, AppWidgetManager mgr, int appWidgetId) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_hero_schedule);
        ChronoWidgetDataHelper.WidgetTheme theme = ChronoWidgetDataHelper.getWidgetTheme(context);
        ChronoWidgetDataHelper.applyWidgetSurface(context, rv, R.id.hs_root, theme);
        rv.setInt(R.id.hs_footer_tasks, "setBackgroundResource", theme.footerBgRes());

        // Header scene banner bitmap (compact ~403 KB ARGB_8888, zero Binder risk)
        Bitmap heroBmp = ChronoWidgetDataHelper.composeHeroCardBitmap(context, "hero_schedule", 560, 180, 28f, theme);
        rv.setImageViewBitmap(R.id.hs_hero_bg_image, heroBmp);

        int subInk = Color.argb(0xDC, Color.red(theme.skyink), Color.green(theme.skyink), Color.blue(theme.skyink));
        int dayOffset = ChronoWidgetDataHelper.getWidgetDayOffset(context, appWidgetId);
        Calendar cal = Calendar.getInstance();
        cal.add(Calendar.DAY_OF_YEAR, dayOffset);
        List<ChronoWidgetDataHelper.ClassItem> classes = ChronoWidgetDataHelper.getClassesForJsDay(context, ChronoWidgetDataHelper.calendarToJsDay(cal));
        ChronoWidgetDataHelper.NextClassInfo nextInfo = ChronoWidgetDataHelper.computeNextClassInfo(context);

        int dotColor = nextInfo.mode == 1
            ? (theme.dark ? Color.parseColor("#FBBF24") : Color.parseColor("#D97706"))
            : (nextInfo.mode == 0 ? theme.flag : (theme.dark ? Color.parseColor("#34D399") : Color.parseColor("#059669")));

        int[] pillViews = new int[] { R.id.hs_status_pill_bg, R.id.hs_btn_prev, R.id.hs_btn_today, R.id.hs_btn_next, R.id.hs_btn_refresh };
        if (Build.VERSION.SDK_INT >= 31) {
            for (int vid : pillViews) {
                rv.setInt(vid, "setBackgroundResource", R.drawable.widget_hero_pill_bg);
                rv.setColorStateList(vid, "setBackgroundTintList", ColorStateList.valueOf(theme.statusBg));
            }
        } else {
            int pillRes = theme.dark ? R.drawable.widget_hero_pill_bg : R.drawable.widget_hero_pill_bg_light;
            for (int vid : pillViews) {
                rv.setInt(vid, "setBackgroundResource", pillRes);
            }
        }
        rv.setInt(R.id.hs_status_dot, "setColorFilter", dotColor);
        rv.setTextViewText(R.id.hs_status_label, dayOffset == 0 ? nextInfo.heroStatusLabel : ChronoWidgetDataHelper.formatRelativeDayBadge(dayOffset));
        rv.setTextColor(R.id.hs_status_label, theme.skyaccent);

        if (dayOffset == 0) {
            rv.setTextViewText(R.id.hs_hero_title, nextInfo.name);
            String meta = nextInfo.mode == 3
                ? (ChronoWidgetDataHelper.formatThaiHeaderDate(cal) + " • วันว่าง")
                : (nextInfo.timeRange + (nextInfo.room != null && !nextInfo.room.isEmpty() ? (" · " + nextInfo.room) : ""));
            rv.setTextViewText(R.id.hs_hero_meta, meta);
            rv.setTextViewText(R.id.hs_date_sub, ChronoWidgetDataHelper.formatThaiHeaderDate(cal) + " • " + classes.size() + " คาบ · " + nextInfo.countdown);
        } else {
            rv.setTextViewText(R.id.hs_hero_title, ChronoWidgetDataHelper.formatThaiHeaderDate(cal));
            rv.setTextViewText(R.id.hs_hero_meta, ChronoWidgetDataHelper.formatRelativeDayBadge(dayOffset) + " • " + classes.size() + " คาบเรียน");
            rv.setTextViewText(R.id.hs_date_sub, classes.isEmpty() ? "ไม่มีคาบเรียนในวันนี้" : ("คาบแรก " + classes.get(0).startTime + " · " + classes.get(0).code));
        }

        rv.setTextColor(R.id.hs_hero_title, theme.skyink);
        rv.setTextColor(R.id.hs_hero_meta, subInk);
        rv.setTextColor(R.id.hs_date_sub, theme.skyaccent);
        rv.setTextColor(R.id.hs_btn_prev, theme.skyink);
        rv.setTextColor(R.id.hs_btn_next, theme.skyink);
        rv.setTextColor(R.id.hs_btn_refresh, theme.skyaccent);
        rv.setTextColor(R.id.hs_btn_today, dayOffset == 0 ? theme.skyaccent : (theme.dark ? Color.parseColor("#FBBF24") : Color.parseColor("#B45309")));
        rv.setTextColor(R.id.hs_empty_title, theme.ink);

        // Reuse ChronoWidgetService for the scrollable class rows below!
        Intent listIntent = new Intent(context, ChronoWidgetService.class);
        listIntent.putExtra("appWidgetId", appWidgetId);
        listIntent.setData(Uri.parse("chrono://herosched/" + appWidgetId + "/" + dayOffset + "/" + System.currentTimeMillis()));
        rv.setRemoteAdapter(R.id.hs_class_list, listIntent);
        rv.setEmptyView(R.id.hs_class_list, R.id.hs_empty_view);
        rv.setTextViewText(
            R.id.hs_empty_title,
            dayOffset == 0 ? "ไม่มีคาบเรียนในวันนี้" : ("ไม่มีคาบเรียนใน" + ChronoWidgetDataHelper.formatThaiHeaderDate(cal))
        );

        // Upcoming tasks / exam footer
        int warnColor = theme.dark ? Color.parseColor("#FBBF24") : Color.parseColor("#B45309");
        int okColor = theme.dark ? Color.parseColor("#34D399") : Color.parseColor("#047857");
        int urgentColor = theme.dark ? Color.parseColor("#FB7185") : Color.parseColor("#BE123C");

        ChronoWidgetDataHelper.TasksFooterSummary footerTasks = ChronoWidgetDataHelper.computeUpcomingTasksFooter(context);
        ChronoWidgetDataHelper.ExamCountdownInfo nextExam = ChronoWidgetDataHelper.computeNextExamInfo(context);
        String footerTab = "tasks";
        if (footerTasks.upcoming48hCount > 0) {
            String badge = footerTasks.urgentCount > 0
                ? ("🔥 ด่วน " + footerTasks.urgentCount + " / 48ชม.")
                : ("งาน 48 ชม. (" + footerTasks.upcoming48hCount + ")");
            rv.setTextViewText(R.id.hs_footer_badge, badge);
            rv.setTextColor(R.id.hs_footer_badge, footerTasks.urgentCount > 0 ? urgentColor : warnColor);
            String txt = (footerTasks.soonestTitle == null || footerTasks.soonestTitle.isEmpty())
                ? ("มีรายการใกล้ถึงกำหนด " + footerTasks.upcoming48hCount + " รายการ")
                : (footerTasks.soonestDueShort + " • " + footerTasks.soonestTitle);
            rv.setTextViewText(R.id.hs_footer_text, txt);
            rv.setTextColor(R.id.hs_footer_text, theme.ink);
        } else if (nextExam.hasExam && nextExam.daysRemaining <= 7) {
            footerTab = "focus";
            rv.setTextViewText(R.id.hs_footer_badge, "📝 สอบอีก " + nextExam.countNum + " " + (nextExam.daysRemaining >= 1 ? "วัน" : nextExam.countUnit));
            rv.setTextColor(R.id.hs_footer_badge, nextExam.urgency == 2 ? urgentColor : theme.accent);
            String label = (!nextExam.courseCode.isEmpty() ? (nextExam.courseCode + " • ") : "") + nextExam.title;
            rv.setTextViewText(R.id.hs_footer_text, label);
            rv.setTextColor(R.id.hs_footer_text, theme.ink);
        } else {
            rv.setTextViewText(R.id.hs_footer_badge, "✓ 48 ชม.");
            rv.setTextColor(R.id.hs_footer_badge, okColor);
            rv.setTextViewText(R.id.hs_footer_text, "เคลียร์หมดแล้ว ไม่มีงานค้างใน 48 ชม.");
            rv.setTextColor(R.id.hs_footer_text, theme.muted);
        }

        // Actions
        rv.setOnClickPendingIntent(R.id.hs_btn_prev, buildActionPI(context, ACTION_HS_PREV_DAY, appWidgetId, 71));
        rv.setOnClickPendingIntent(R.id.hs_btn_today, buildActionPI(context, ACTION_HS_TODAY, appWidgetId, 72));
        rv.setOnClickPendingIntent(R.id.hs_btn_next, buildActionPI(context, ACTION_HS_NEXT_DAY, appWidgetId, 73));
        rv.setOnClickPendingIntent(R.id.hs_btn_refresh, buildActionPI(context, ACTION_HS_REFRESH, appWidgetId, 74));

        PendingIntent launchToday = buildLaunchAppPI(context, appWidgetId, "today", 75);
        PendingIntent launchFooter = buildLaunchAppPI(context, appWidgetId, footerTab, 76);
        rv.setOnClickPendingIntent(R.id.hs_header_info, launchToday);
        rv.setOnClickPendingIntent(R.id.hs_hero_bg_image, launchToday);
        rv.setOnClickPendingIntent(R.id.hs_empty_view, launchToday);
        rv.setOnClickPendingIntent(R.id.hs_footer_tasks, launchFooter);

        Intent itemIntent = new Intent(context, MainActivity.class);
        itemIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int fillFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        rv.setPendingIntentTemplate(R.id.hs_class_list, PendingIntent.getActivity(context, (appWidgetId * 100) + 77, itemIntent, fillFlags));

        mgr.updateAppWidget(appWidgetId, rv);
        mgr.notifyAppWidgetViewDataChanged(appWidgetId, R.id.hs_class_list);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager mgr, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, mgr, appWidgetId, newOptions);
        updateSingleWidget(context, mgr, appWidgetId);
    }

    @Override
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelAutoUpdate(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();
        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        int id = intent.getIntExtra("appWidgetId", 0);
        if (ACTION_HS_PREV_DAY.equals(action) && id != 0) {
            ChronoWidgetDataHelper.setWidgetDayOffset(context, id, ChronoWidgetDataHelper.getWidgetDayOffset(context, id) - 1);
            updateSingleWidget(context, mgr, id);
            return;
        }
        if (ACTION_HS_NEXT_DAY.equals(action) && id != 0) {
            ChronoWidgetDataHelper.setWidgetDayOffset(context, id, ChronoWidgetDataHelper.getWidgetDayOffset(context, id) + 1);
            updateSingleWidget(context, mgr, id);
            return;
        }
        if (ACTION_HS_TODAY.equals(action) && id != 0) {
            ChronoWidgetDataHelper.resetWidgetDayOffset(context, id);
            updateSingleWidget(context, mgr, id);
            return;
        }
        if (ACTION_HS_REFRESH.equals(action)
            || ACTION_HS_AUTO_TICK.equals(action)
            || Intent.ACTION_DATE_CHANGED.equals(action)
            || Intent.ACTION_TIME_CHANGED.equals(action)
            || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
            || Intent.ACTION_BOOT_COMPLETED.equals(action)) {
            updateAllWidgets(context);
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager mgr, int[] appWidgetIds) {
        for (int id : appWidgetIds) {
            updateSingleWidget(context, mgr, id);
        }
        scheduleNextBoundaryUpdate(context);
    }
}
