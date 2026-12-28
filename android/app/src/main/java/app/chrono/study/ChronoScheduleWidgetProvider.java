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
        return updateAllWidgets(context) + ChronoMiniWidgetProvider.updateAllWidgets(context) + ChronoTasksWidgetProvider.updateAllWidgets(context);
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
        String str;
        StringBuilder sb;
        String str2;
        String str3;
        RemoteViews remoteViews = new RemoteViews(context.getPackageName(), R.layout.widget_schedule);
        remoteViews.setInt(R.id.widget_root, "setBackgroundResource", ChronoWidgetDataHelper.getWidgetBgResId(context));
        int themeAccentColor = ChronoWidgetDataHelper.getThemeAccentColor(context);
        int widgetDayOffset = ChronoWidgetDataHelper.getWidgetDayOffset(context, i);
        Calendar calendar = Calendar.getInstance();
        calendar.add(6, widgetDayOffset);
        List<ChronoWidgetDataHelper.ClassItem> classesForJsDay = ChronoWidgetDataHelper.getClassesForJsDay(context, ChronoWidgetDataHelper.calendarToJsDay(calendar));
        remoteViews.setTextViewText(R.id.widget_date_title, ChronoWidgetDataHelper.formatThaiHeaderDate(calendar));
        remoteViews.setTextViewText(R.id.widget_day_badge, ChronoWidgetDataHelper.formatRelativeDayBadge(widgetDayOffset) + " • " + classesForJsDay.size() + " คาบ");
        int i2 = R.id.widget_btn_today;
        if (widgetDayOffset != 0) {
            themeAccentColor = Color.parseColor("#F59E0B");
        }
        remoteViews.setTextColor(i2, themeAccentColor);
        ChronoWidgetDataHelper.StatusSummary statusSummaryComputeTodayStatus = ChronoWidgetDataHelper.computeTodayStatus(context);
        remoteViews.setTextViewText(R.id.widget_status_label, statusSummaryComputeTodayStatus.label);
        remoteViews.setTextViewText(R.id.widget_status_detail, statusSummaryComputeTodayStatus.detail);
        if (statusSummaryComputeTodayStatus.mode == 0) {
            remoteViews.setInt(R.id.widget_status_banner, "setBackgroundResource", R.drawable.widget_status_live_bg);
            remoteViews.setTextColor(R.id.widget_status_label, Color.parseColor("#22D3EE"));
        } else if (statusSummaryComputeTodayStatus.mode == 1) {
            remoteViews.setInt(R.id.widget_status_banner, "setBackgroundResource", R.drawable.widget_status_wait_bg);
            remoteViews.setTextColor(R.id.widget_status_label, Color.parseColor("#FBBF24"));
        } else {
            remoteViews.setInt(R.id.widget_status_banner, "setBackgroundResource", R.drawable.widget_status_done_bg);
            remoteViews.setTextColor(R.id.widget_status_label, Color.parseColor("#34D399"));
        }
        Intent intent = new Intent(context, (Class<?>) ChronoWidgetService.class);
        intent.putExtra("appWidgetId", i);
        intent.setData(Uri.parse("chrono://widget/" + i + "/" + widgetDayOffset + "/" + System.currentTimeMillis()));
        remoteViews.setRemoteAdapter(R.id.widget_class_list, intent);
        remoteViews.setEmptyView(R.id.widget_class_list, R.id.widget_empty_view);
        if (widgetDayOffset == 0) {
            str = "ไม่มีคาบเรียนในวันนี้";
        } else {
            str = "ไม่มีคาบเรียนใน" + ChronoWidgetDataHelper.formatThaiHeaderDate(calendar);
        }
        remoteViews.setTextViewText(R.id.widget_empty_title, str);
        ChronoWidgetDataHelper.TasksFooterSummary tasksFooterSummaryComputeUpcomingTasksFooter = ChronoWidgetDataHelper.computeUpcomingTasksFooter(context);
        if (tasksFooterSummaryComputeUpcomingTasksFooter.upcoming48hCount > 0) {
            int i3 = R.id.widget_footer_badge;
            if (tasksFooterSummaryComputeUpcomingTasksFooter.urgentCount > 0) {
                sb = new StringBuilder("🔥 ด่วน ");
                sb.append(tasksFooterSummaryComputeUpcomingTasksFooter.urgentCount);
                str2 = " / 48ชม.";
            } else {
                sb = new StringBuilder("งาน 48 ชม. (");
                sb.append(tasksFooterSummaryComputeUpcomingTasksFooter.upcoming48hCount);
                str2 = ")";
            }
            sb.append(str2);
            remoteViews.setTextViewText(i3, sb.toString());
            remoteViews.setTextColor(R.id.widget_footer_badge, tasksFooterSummaryComputeUpcomingTasksFooter.urgentCount > 0 ? Color.parseColor("#FB7185") : Color.parseColor("#FBBF24"));
            if (tasksFooterSummaryComputeUpcomingTasksFooter.soonestTitle == null || tasksFooterSummaryComputeUpcomingTasksFooter.soonestTitle.isEmpty()) {
                str3 = "มีรายการใกล้ถึงกำหนด " + tasksFooterSummaryComputeUpcomingTasksFooter.upcoming48hCount + " รายการ";
            } else {
                str3 = tasksFooterSummaryComputeUpcomingTasksFooter.soonestDueShort + " • " + tasksFooterSummaryComputeUpcomingTasksFooter.soonestTitle;
            }
            remoteViews.setTextViewText(R.id.widget_footer_text, str3);
            remoteViews.setTextColor(R.id.widget_footer_text, Color.parseColor("#E4E4E7"));
        } else {
            remoteViews.setTextViewText(R.id.widget_footer_badge, "✓ 48 ชม.");
            remoteViews.setTextColor(R.id.widget_footer_badge, Color.parseColor("#34D399"));
            remoteViews.setTextViewText(R.id.widget_footer_text, "เคลียร์หมดแล้ว ไม่มีงานค้างใน 48 ชม.");
            remoteViews.setTextColor(R.id.widget_footer_text, Color.parseColor("#A1A1AA"));
        }
        remoteViews.setOnClickPendingIntent(R.id.widget_btn_prev, buildActionPI(context, ACTION_PREV_DAY, i, 10));
        remoteViews.setOnClickPendingIntent(R.id.widget_btn_today, buildActionPI(context, ACTION_TODAY, i, 11));
        remoteViews.setOnClickPendingIntent(R.id.widget_btn_next, buildActionPI(context, ACTION_NEXT_DAY, i, 12));
        remoteViews.setOnClickPendingIntent(R.id.widget_btn_refresh, buildActionPI(context, ACTION_REFRESH, i, 13));
        PendingIntent pendingIntentBuildLaunchAppPI = buildLaunchAppPI(context, i, "today", 20);
        PendingIntent pendingIntentBuildLaunchAppPI2 = buildLaunchAppPI(context, i, "tasks", 21);
        remoteViews.setOnClickPendingIntent(R.id.widget_header_info, pendingIntentBuildLaunchAppPI);
        remoteViews.setOnClickPendingIntent(R.id.widget_status_banner, pendingIntentBuildLaunchAppPI);
        remoteViews.setOnClickPendingIntent(R.id.widget_empty_view, pendingIntentBuildLaunchAppPI);
        remoteViews.setOnClickPendingIntent(R.id.widget_footer_tasks, pendingIntentBuildLaunchAppPI2);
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
