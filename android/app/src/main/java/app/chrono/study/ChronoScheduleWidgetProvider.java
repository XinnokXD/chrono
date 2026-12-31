package app.chrono.study;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.view.accessibility.AccessibilityEventCompat;
import java.util.Calendar;
import java.util.List;

/* JADX INFO: loaded from: classes.dex */
public class ChronoScheduleWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_AUTO_TICK = "app.chrono.study.widget.AUTO_TICK";
    public static final String ACTION_NEXT_DAY = "app.chrono.study.widget.NEXT_DAY";
    public static final String ACTION_PREV_DAY = "app.chrono.study.widget.PREV_DAY";
    public static final String ACTION_REFRESH = "app.chrono.study.widget.REFRESH";
    public static final String ACTION_TODAY = "app.chrono.study.widget.TODAY";

    private static PendingIntent buildActionPI(Context context, String str, int i, int i2) {
        Intent intent = new Intent(context, (Class<?>) ChronoScheduleWidgetProvider.class);
        intent.setAction(str);
        intent.putExtra("appWidgetId", i);
        return PendingIntent.getBroadcast(context, (i * 100) + i2, intent, (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 134217728);
    }

    private static PendingIntent buildLaunchAppPI(Context context, int i, String str, int i2) {
        Intent intent = new Intent(context, (Class<?>) MainActivity.class);
        intent.setFlags(335544320);
        intent.putExtra("open_tab", str);
        return PendingIntent.getActivity(context, (i * 100) + i2, intent, (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 134217728);
    }

    private static void cancelAutoUpdate(Context context) {
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (alarmManager == null) {
                return;
            }
            Intent intent = new Intent(context, (Class<?>) ChronoScheduleWidgetProvider.class);
            intent.setAction(ACTION_AUTO_TICK);
            PendingIntent broadcast = PendingIntent.getBroadcast(context, 77701, intent, (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 536870912);
            if (broadcast != null) {
                alarmManager.cancel(broadcast);
            }
        } catch (Exception unused) {
        }
    }

    private static void scheduleNextBoundaryUpdate(Context context) {
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (alarmManager == null) {
                return;
            }
            ChronoWidgetDataHelper.StatusSummary statusSummaryComputeTodayStatus = ChronoWidgetDataHelper.computeTodayStatus(context);
            long jCurrentTimeMillis = System.currentTimeMillis();
            long jMax = Math.max(jCurrentTimeMillis + 60000, Math.min(statusSummaryComputeTodayStatus.nextTransitionMillis, 900000 + jCurrentTimeMillis));
            Intent intent = new Intent(context, (Class<?>) ChronoScheduleWidgetProvider.class);
            intent.setAction(ACTION_AUTO_TICK);
            PendingIntent broadcast = PendingIntent.getBroadcast(context, 77701, intent, (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 134217728);
            if (Build.VERSION.SDK_INT >= 23) {
                alarmManager.setAndAllowWhileIdle(1, jMax, broadcast);
            } else {
                alarmManager.set(1, jMax, broadcast);
            }
        } catch (Exception unused) {
        }
    }

    public static int updateAllChronoWidgets(Context context) {
        return updateAllWidgets(context)
                + ChronoMiniWidgetProvider.updateAllWidgets(context)
                + ChronoTasksWidgetProvider.updateAllWidgets(context)
                + ChronoExamWidgetProvider.updateAllWidgets(context)
                + ChronoHeroWidgetProvider.updateAllWidgets(context)
                + ChronoHeroScheduleWidgetProvider.updateAllWidgets(context);
    }

    public static int updateAllWidgets(Context context) {
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        int[] appWidgetIds = appWidgetManager.getAppWidgetIds(new ComponentName(context, (Class<?>) ChronoScheduleWidgetProvider.class));
        if (appWidgetIds == null || appWidgetIds.length <= 0) {
            return 0;
        }
        for (int i : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, i);
        }
        scheduleNextBoundaryUpdate(context);
        return appWidgetIds.length;
    }

    public static void updateSingleWidget(Context context, AppWidgetManager appWidgetManager, int i) {
        RemoteViews remoteViews = new RemoteViews(context.getPackageName(), R.layout.widget_schedule);
        ChronoWidgetDataHelper.WidgetTheme theme = ChronoWidgetDataHelper.getWidgetTheme(context);
        ChronoWidgetDataHelper.applyWidgetSurface(context, remoteViews, R.id.widget_root, theme);

        int btnBg = theme.headerBtnBgRes();
        remoteViews.setInt(R.id.widget_btn_prev, "setBackgroundResource", btnBg);
        remoteViews.setInt(R.id.widget_btn_today, "setBackgroundResource", btnBg);
        remoteViews.setInt(R.id.widget_btn_next, "setBackgroundResource", btnBg);
        remoteViews.setInt(R.id.widget_btn_refresh, "setBackgroundResource", btnBg);
        remoteViews.setInt(R.id.widget_footer_tasks, "setBackgroundResource", theme.footerBgRes());

        remoteViews.setTextColor(R.id.widget_brand, theme.accent);
        remoteViews.setTextColor(R.id.widget_day_badge, theme.muted);
        remoteViews.setTextColor(R.id.widget_date_title, theme.ink);
        remoteViews.setTextColor(R.id.widget_btn_prev, theme.ink);
        remoteViews.setTextColor(R.id.widget_btn_next, theme.ink);
        remoteViews.setTextColor(R.id.widget_btn_refresh, theme.muted);
        remoteViews.setTextColor(R.id.widget_empty_title, theme.ink);

        int widgetDayOffset = ChronoWidgetDataHelper.getWidgetDayOffset(context, i);
        Calendar calendar = Calendar.getInstance();
        calendar.add(6, widgetDayOffset);
        List<ChronoWidgetDataHelper.ClassItem> classesForJsDay = ChronoWidgetDataHelper.getClassesForJsDay(context, ChronoWidgetDataHelper.calendarToJsDay(calendar));
        remoteViews.setTextViewText(R.id.widget_date_title, ChronoWidgetDataHelper.formatThaiHeaderDate(calendar));
        remoteViews.setTextViewText(R.id.widget_day_badge, ChronoWidgetDataHelper.formatRelativeDayBadge(widgetDayOffset) + " • " + classesForJsDay.size() + " คาบ");

        int warnColor = theme.dark ? Color.parseColor("#FBBF24") : Color.parseColor("#B45309");
        int okColor = theme.dark ? Color.parseColor("#34D399") : Color.parseColor("#047857");
        int urgentColor = theme.dark ? Color.parseColor("#FB7185") : Color.parseColor("#BE123C");

        remoteViews.setTextColor(R.id.widget_btn_today, widgetDayOffset == 0 ? theme.accent : warnColor);

        ChronoWidgetDataHelper.StatusSummary status = ChronoWidgetDataHelper.computeTodayStatus(context);
        remoteViews.setTextViewText(R.id.widget_status_label, status.label);
        remoteViews.setTextViewText(R.id.widget_status_detail, status.detail);
        remoteViews.setTextColor(R.id.widget_status_detail, theme.ink);
        if (!theme.dark) {
            remoteViews.setInt(R.id.widget_status_banner, "setBackgroundResource", theme.footerBgRes());
        } else if (status.mode == 0) {
            remoteViews.setInt(R.id.widget_status_banner, "setBackgroundResource", R.drawable.widget_status_live_bg);
        } else if (status.mode == 1) {
            remoteViews.setInt(R.id.widget_status_banner, "setBackgroundResource", R.drawable.widget_status_wait_bg);
        } else {
            remoteViews.setInt(R.id.widget_status_banner, "setBackgroundResource", R.drawable.widget_status_done_bg);
        }

        if (status.mode == 0) {
            remoteViews.setTextColor(R.id.widget_status_label, theme.accent);
        } else if (status.mode == 1) {
            remoteViews.setTextColor(R.id.widget_status_label, warnColor);
        } else {
            remoteViews.setTextColor(R.id.widget_status_label, okColor);
        }

        Intent intent = new Intent(context, (Class<?>) ChronoWidgetService.class);
        intent.putExtra("appWidgetId", i);
        intent.setData(Uri.parse("chrono://widget/" + i + "/" + widgetDayOffset + "/" + System.currentTimeMillis()));
        remoteViews.setRemoteAdapter(R.id.widget_class_list, intent);
        remoteViews.setEmptyView(R.id.widget_class_list, R.id.widget_empty_view);
        remoteViews.setTextViewText(
            R.id.widget_empty_title,
            widgetDayOffset == 0 ? "ไม่มีคาบเรียนในวันนี้" : "ไม่มีคาบเรียนใน" + ChronoWidgetDataHelper.formatThaiHeaderDate(calendar)
        );

        ChronoWidgetDataHelper.TasksFooterSummary footerTasks = ChronoWidgetDataHelper.computeUpcomingTasksFooter(context);
        ChronoWidgetDataHelper.ExamCountdownInfo nextExam = ChronoWidgetDataHelper.computeNextExamInfo(context);
        String footerTab = "tasks";

        if (footerTasks.upcoming48hCount > 0) {
            String badge = footerTasks.urgentCount > 0
                ? ("🔥 ด่วน " + footerTasks.urgentCount + " / 48ชม.")
                : ("งาน 48 ชม. (" + footerTasks.upcoming48hCount + ")");
            remoteViews.setTextViewText(R.id.widget_footer_badge, badge);
            remoteViews.setTextColor(R.id.widget_footer_badge, footerTasks.urgentCount > 0 ? urgentColor : warnColor);
            String txt = (footerTasks.soonestTitle == null || footerTasks.soonestTitle.isEmpty())
                ? ("มีรายการใกล้ถึงกำหนด " + footerTasks.upcoming48hCount + " รายการ")
                : (footerTasks.soonestDueShort + " • " + footerTasks.soonestTitle);
            remoteViews.setTextViewText(R.id.widget_footer_text, txt);
            remoteViews.setTextColor(R.id.widget_footer_text, theme.ink);
        } else if (nextExam.hasExam && nextExam.daysRemaining <= 7) {
            footerTab = "focus";
            remoteViews.setTextViewText(R.id.widget_footer_badge, "📝 สอบอีก " + nextExam.countNum + " " + (nextExam.daysRemaining >= 1 ? "วัน" : nextExam.countUnit));
            remoteViews.setTextColor(R.id.widget_footer_badge, nextExam.urgency == 2 ? urgentColor : theme.accent);
            String label = (!nextExam.courseCode.isEmpty() ? (nextExam.courseCode + " • ") : "") + nextExam.title;
            remoteViews.setTextViewText(R.id.widget_footer_text, label);
            remoteViews.setTextColor(R.id.widget_footer_text, theme.ink);
        } else {
            remoteViews.setTextViewText(R.id.widget_footer_badge, "✓ 48 ชม.");
            remoteViews.setTextColor(R.id.widget_footer_badge, okColor);
            remoteViews.setTextViewText(R.id.widget_footer_text, "เคลียร์หมดแล้ว ไม่มีงานค้างใน 48 ชม.");
            remoteViews.setTextColor(R.id.widget_footer_text, theme.muted);
        }

        remoteViews.setOnClickPendingIntent(R.id.widget_btn_prev, buildActionPI(context, ACTION_PREV_DAY, i, 10));
        remoteViews.setOnClickPendingIntent(R.id.widget_btn_today, buildActionPI(context, ACTION_TODAY, i, 11));
        remoteViews.setOnClickPendingIntent(R.id.widget_btn_next, buildActionPI(context, ACTION_NEXT_DAY, i, 12));
        remoteViews.setOnClickPendingIntent(R.id.widget_btn_refresh, buildActionPI(context, ACTION_REFRESH, i, 13));
        PendingIntent launchToday = buildLaunchAppPI(context, i, "today", 20);
        PendingIntent launchFooter = buildLaunchAppPI(context, i, footerTab, 21);
        remoteViews.setOnClickPendingIntent(R.id.widget_header_info, launchToday);
        remoteViews.setOnClickPendingIntent(R.id.widget_status_banner, launchToday);
        remoteViews.setOnClickPendingIntent(R.id.widget_empty_view, launchToday);
        remoteViews.setOnClickPendingIntent(R.id.widget_footer_tasks, launchFooter);
        Intent intent2 = new Intent(context, (Class<?>) MainActivity.class);
        intent2.setFlags(335544320);
        remoteViews.setPendingIntentTemplate(R.id.widget_class_list, PendingIntent.getActivity(context, (i * 100) + 30, intent2, (Build.VERSION.SDK_INT >= 31 ? 33554432 : 0) | 134217728));
        appWidgetManager.updateAppWidget(i, remoteViews);
        appWidgetManager.notifyAppWidgetViewDataChanged(i, R.id.widget_class_list);
    }

    @Override // android.appwidget.AppWidgetProvider
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelAutoUpdate(context);
    }

    @Override // android.appwidget.AppWidgetProvider, android.content.BroadcastReceiver
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) {
            return;
        }
        String action = intent.getAction();
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        int intExtra = intent.getIntExtra("appWidgetId", 0);
        if (ACTION_PREV_DAY.equals(action) && intExtra != 0) {
            ChronoWidgetDataHelper.setWidgetDayOffset(context, intExtra, ChronoWidgetDataHelper.getWidgetDayOffset(context, intExtra) - 1);
            updateSingleWidget(context, appWidgetManager, intExtra);
            return;
        }
        if (ACTION_NEXT_DAY.equals(action) && intExtra != 0) {
            ChronoWidgetDataHelper.setWidgetDayOffset(context, intExtra, ChronoWidgetDataHelper.getWidgetDayOffset(context, intExtra) + 1);
            updateSingleWidget(context, appWidgetManager, intExtra);
            return;
        }
        if (ACTION_TODAY.equals(action) && intExtra != 0) {
            ChronoWidgetDataHelper.resetWidgetDayOffset(context, intExtra);
            updateSingleWidget(context, appWidgetManager, intExtra);
        } else if (ACTION_REFRESH.equals(action) || ACTION_AUTO_TICK.equals(action) || "android.intent.action.DATE_CHANGED".equals(action) || "android.intent.action.TIME_SET".equals(action) || "android.intent.action.TIMEZONE_CHANGED".equals(action) || "android.intent.action.BOOT_COMPLETED".equals(action)) {
            updateAllWidgets(context);
        }
    }

    @Override // android.appwidget.AppWidgetProvider
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] iArr) {
        for (int i : iArr) {
            updateSingleWidget(context, appWidgetManager, i);
        }
        scheduleNextBoundaryUpdate(context);
    }
}
