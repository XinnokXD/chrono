package app.chrono.study;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.ColorStateList;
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
        ChronoWidgetDataHelper.WidgetTheme theme = ChronoWidgetDataHelper.getWidgetTheme(context);
        ChronoWidgetDataHelper.applyWidgetSurface(context, remoteViews, R.id.mini_root, theme);
        remoteViews.setInt(R.id.mini_btn_refresh, "setBackgroundResource", theme.headerBtnBgRes());
        remoteViews.setTextColor(R.id.mini_btn_refresh, theme.muted);
        remoteViews.setInt(R.id.mini_footer, "setBackgroundResource", theme.footerBgRes());

        ChronoWidgetDataHelper.NextClassInfo info = ChronoWidgetDataHelper.computeNextClassInfo(context);
        int colorSafe = ChronoWidgetDataHelper.parseColorSafe(info.color, "#06B6D4");
        int waitColor = theme.dark ? Color.parseColor("#FBBF24") : Color.parseColor("#B45309");
        int okColor = theme.dark ? Color.parseColor("#34D399") : Color.parseColor("#047857");

        remoteViews.setTextViewText(R.id.mini_status_pill, info.statusPill);
        if (info.mode == 0) {
            remoteViews.setTextColor(R.id.mini_status_pill, theme.accent);
            remoteViews.setTextColor(R.id.mini_countdown, theme.accent);
        } else if (info.mode == 1) {
            remoteViews.setTextColor(R.id.mini_status_pill, waitColor);
            remoteViews.setTextColor(R.id.mini_countdown, waitColor);
        } else {
            remoteViews.setTextColor(R.id.mini_status_pill, okColor);
            remoteViews.setTextColor(R.id.mini_countdown, theme.muted);
        }
        remoteViews.setInt(R.id.mini_accent_bar, "setBackgroundColor", colorSafe);
        remoteViews.setTextViewText(R.id.mini_course_code, info.code);
        remoteViews.setTextColor(R.id.mini_course_code, theme.dark ? colorSafe : theme.accent);
        remoteViews.setTextViewText(R.id.mini_course_name, info.name);
        remoteViews.setTextColor(R.id.mini_course_name, theme.ink);
        remoteViews.setTextViewText(R.id.mini_countdown, info.countdown);
        remoteViews.setTextViewText(R.id.mini_time, info.timeRange);
        remoteViews.setTextColor(R.id.mini_time, theme.ink);

        String roomOrExam = info.room.isEmpty() ? "Chrono" : info.room;
        if (info.mode >= 2) {
            ChronoWidgetDataHelper.ExamCountdownInfo exam = ChronoWidgetDataHelper.computeNextExamInfo(context);
            if (exam.hasExam && exam.daysRemaining <= 14) {
                roomOrExam = "📝 สอบอีก " + exam.countNum + " " + (exam.daysRemaining >= 1 ? "วัน" : exam.countUnit);
            }
        }
        remoteViews.setTextViewText(R.id.mini_room, roomOrExam);
        remoteViews.setTextColor(R.id.mini_room, theme.muted);

        if (info.mode == 0) {
            remoteViews.setViewVisibility(R.id.mini_progress, 0);
            remoteViews.setProgressBar(R.id.mini_progress, 100, info.progressPercent, false);
            if (Build.VERSION.SDK_INT >= 31) {
                remoteViews.setColorStateList(R.id.mini_progress, "setProgressTintList", ColorStateList.valueOf(theme.accent));
            }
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
