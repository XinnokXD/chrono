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

/* JADX INFO: loaded from: classes.dex */
public class ChronoMiniWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_MINI_REFRESH = "app.chrono.study.widget.MINI_REFRESH";
    public static final String ACTION_MINI_TICK = "app.chrono.study.widget.MINI_TICK";

    private static void cancelAutoTick(Context context) {
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (alarmManager == null) {
                return;
            }
            Intent intent = new Intent(context, (Class<?>) ChronoMiniWidgetProvider.class);
            intent.setAction(ACTION_MINI_TICK);
            PendingIntent broadcast = PendingIntent.getBroadcast(context, 77702, intent, (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 536870912);
            if (broadcast != null) {
                alarmManager.cancel(broadcast);
            }
        } catch (Exception unused) {
        }
    }

    private static void scheduleNextTick(Context context) {
        try {
            AlarmManager alarmManager = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (alarmManager == null) {
                return;
            }
            long jMax = Math.max(System.currentTimeMillis() + 60000, ChronoWidgetDataHelper.computeNextClassInfo(context).nextRefreshMillis);
            Intent intent = new Intent(context, (Class<?>) ChronoMiniWidgetProvider.class);
            intent.setAction(ACTION_MINI_TICK);
            PendingIntent broadcast = PendingIntent.getBroadcast(context, 77702, intent, (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 134217728);
            if (Build.VERSION.SDK_INT >= 23) {
                alarmManager.setAndAllowWhileIdle(1, jMax, broadcast);
            } else {
                alarmManager.set(1, jMax, broadcast);
            }
        } catch (Exception unused) {
        }
    }

    public static int updateAllWidgets(Context context) {
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        int[] appWidgetIds = appWidgetManager.getAppWidgetIds(new ComponentName(context, (Class<?>) ChronoMiniWidgetProvider.class));
        if (appWidgetIds == null || appWidgetIds.length <= 0) {
            return 0;
        }
        for (int i : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, i);
        }
        scheduleNextTick(context);
        return appWidgetIds.length;
    }

    public static void updateSingleWidget(Context context, AppWidgetManager appWidgetManager, int i) {
        RemoteViews remoteViews = new RemoteViews(context.getPackageName(), R.layout.widget_mini_next);
        remoteViews.setInt(R.id.mini_root, "setBackgroundResource", ChronoWidgetDataHelper.getWidgetBgResId(context));
        ChronoWidgetDataHelper.NextClassInfo nextClassInfoComputeNextClassInfo = ChronoWidgetDataHelper.computeNextClassInfo(context);
        int colorSafe = ChronoWidgetDataHelper.parseColorSafe(nextClassInfoComputeNextClassInfo.color, "#06B6D4");
        int themeAccentColor = ChronoWidgetDataHelper.getThemeAccentColor(context);
        remoteViews.setTextViewText(R.id.mini_status_pill, nextClassInfoComputeNextClassInfo.statusPill);
        if (nextClassInfoComputeNextClassInfo.mode == 0) {
            remoteViews.setTextColor(R.id.mini_status_pill, themeAccentColor);
            remoteViews.setTextColor(R.id.mini_countdown, themeAccentColor);
        } else if (nextClassInfoComputeNextClassInfo.mode == 1) {
            remoteViews.setTextColor(R.id.mini_status_pill, Color.parseColor("#FBBF24"));
            remoteViews.setTextColor(R.id.mini_countdown, Color.parseColor("#FBBF24"));
        } else {
            remoteViews.setTextColor(R.id.mini_status_pill, Color.parseColor("#34D399"));
            remoteViews.setTextColor(R.id.mini_countdown, Color.parseColor("#A1A1AA"));
        }
        remoteViews.setInt(R.id.mini_accent_bar, "setBackgroundColor", colorSafe);
        remoteViews.setTextViewText(R.id.mini_course_code, nextClassInfoComputeNextClassInfo.code);
        remoteViews.setTextColor(R.id.mini_course_code, colorSafe);
        remoteViews.setTextViewText(R.id.mini_course_name, nextClassInfoComputeNextClassInfo.name);
        remoteViews.setTextViewText(R.id.mini_countdown, nextClassInfoComputeNextClassInfo.countdown);
        remoteViews.setTextViewText(R.id.mini_time, nextClassInfoComputeNextClassInfo.timeRange);
        remoteViews.setTextViewText(R.id.mini_room, nextClassInfoComputeNextClassInfo.room.isEmpty() ? "Chrono" : nextClassInfoComputeNextClassInfo.room);
        if (nextClassInfoComputeNextClassInfo.mode == 0) {
            remoteViews.setViewVisibility(R.id.mini_progress, 0);
            remoteViews.setProgressBar(R.id.mini_progress, 100, nextClassInfoComputeNextClassInfo.progressPercent, false);
        } else {
            remoteViews.setViewVisibility(R.id.mini_progress, 8);
        }
        Intent intent = new Intent(context, (Class<?>) ChronoMiniWidgetProvider.class);
        intent.setAction(ACTION_MINI_REFRESH);
        int i2 = 134217728 | (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0);
        int i3 = i * 100;
        remoteViews.setOnClickPendingIntent(R.id.mini_btn_refresh, PendingIntent.getBroadcast(context, i3 + 51, intent, i2));
        Intent intent2 = new Intent(context, (Class<?>) MainActivity.class);
        intent2.setFlags(335544320);
        intent2.putExtra("open_tab", "today");
        PendingIntent activity = PendingIntent.getActivity(context, i3 + 52, intent2, i2);
        remoteViews.setOnClickPendingIntent(R.id.mini_root, activity);
        remoteViews.setOnClickPendingIntent(R.id.mini_body, activity);
        appWidgetManager.updateAppWidget(i, remoteViews);
    }

    @Override // android.appwidget.AppWidgetProvider
    public void onDisabled(Context context) {
        super.onDisabled(context);
        cancelAutoTick(context);
    }

    @Override // android.appwidget.AppWidgetProvider, android.content.BroadcastReceiver
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) {
            return;
        }
        String action = intent.getAction();
        if (ACTION_MINI_REFRESH.equals(action) || ACTION_MINI_TICK.equals(action) || "android.intent.action.DATE_CHANGED".equals(action) || "android.intent.action.TIME_SET".equals(action) || "android.intent.action.TIMEZONE_CHANGED".equals(action) || "android.intent.action.BOOT_COMPLETED".equals(action)) {
            updateAllWidgets(context);
        }
    }

    @Override // android.appwidget.AppWidgetProvider
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] iArr) {
        for (int i : iArr) {
            updateSingleWidget(context, appWidgetManager, i);
        }
        scheduleNextTick(context);
    }
}
