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
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.core.view.accessibility.AccessibilityEventCompat;

public class ChronoHeroWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_HERO_REFRESH = "app.chrono.study.widget.HERO_REFRESH";
    public static final String ACTION_HERO_TICK = "app.chrono.study.widget.HERO_TICK";

    private static int pendingFlags(boolean immutable) {
        int f = PendingIntent.FLAG_UPDATE_CURRENT;
        if (immutable && Build.VERSION.SDK_INT >= 23) {
            f |= PendingIntent.FLAG_IMMUTABLE;
        }
        return f;
    }

    private static void cancelAutoTick(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (am == null) return;
            Intent intent = new Intent(context, ChronoHeroWidgetProvider.class);
            intent.setAction(ACTION_HERO_TICK);
            int flags = PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0);
            PendingIntent pi = PendingIntent.getBroadcast(context, 77705, intent, flags);
            if (pi != null) am.cancel(pi);
        } catch (Exception ignored) {
        }
    }

    private static void scheduleNextTick(Context context) {
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(NotificationCompat.CATEGORY_ALARM);
            if (am == null) return;
            long triggerAt = Math.max(System.currentTimeMillis() + 60000L, ChronoWidgetDataHelper.computeNextClassInfo(context).nextRefreshMillis);
            Intent intent = new Intent(context, ChronoHeroWidgetProvider.class);
            intent.setAction(ACTION_HERO_TICK);
            PendingIntent pi = PendingIntent.getBroadcast(context, 77705, intent, pendingFlags(true));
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
        int[] ids = mgr.getAppWidgetIds(new ComponentName(context, ChronoHeroWidgetProvider.class));
        if (ids == null || ids.length <= 0) return 0;
        for (int id : ids) {
            updateSingleWidget(context, mgr, id);
        }
        scheduleNextTick(context);
        return ids.length;
    }

    public static void updateSingleWidget(Context context, AppWidgetManager mgr, int appWidgetId) {
        RemoteViews rv = new RemoteViews(context.getPackageName(), R.layout.widget_hero);
        ChronoWidgetDataHelper.WidgetTheme theme = ChronoWidgetDataHelper.getWidgetTheme(context);
        ChronoWidgetDataHelper.NextClassInfo info = ChronoWidgetDataHelper.computeNextClassInfo(context);

        // Compute safe aspect-matched bitmap dimensions (< 660 KB ARGB_8888 to stay safely below Binder limit)
        Bundle opts = mgr.getAppWidgetOptions(appWidgetId);
        int minW = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 320) : 320;
        int minH = opts != null ? opts.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 148) : 148;
        if (minW < 180) minW = 320;
        if (minH < 90) minH = 148;
        float ratio = Math.max(1.45f, Math.min(2.85f, (float) minW / (float) minH));
        int bmpW = 580;
        int bmpH = Math.round(bmpW / ratio);
        if (bmpW * bmpH > 165000) {
            bmpH = 165000 / bmpW;
        }
        float cornerPx = Math.max(22f, Math.min(44f, (24f / Math.max(120f, minH)) * bmpH));

        Bitmap cardBmp = ChronoWidgetDataHelper.composeHeroCardBitmap(context, bmpW, bmpH, cornerPx, theme);
        rv.setImageViewBitmap(R.id.hero_bg_image, cardBmp);

        // Colors synced identically to in-app .v20-hero
        int subInk = Color.argb(0xDC, Color.red(theme.skyink), Color.green(theme.skyink), Color.blue(theme.skyink));
        int dotColor = info.mode == 1
            ? (theme.dark ? Color.parseColor("#FBBF24") : Color.parseColor("#D97706"))
            : (info.mode == 0 ? theme.flag : (theme.dark ? Color.parseColor("#34D399") : Color.parseColor("#059669")));

        if (Build.VERSION.SDK_INT >= 31) {
            rv.setInt(R.id.hero_status_pill_bg, "setBackgroundResource", R.drawable.widget_hero_pill_bg);
            rv.setColorStateList(R.id.hero_status_pill_bg, "setBackgroundTintList", ColorStateList.valueOf(theme.statusBg));
            rv.setInt(R.id.hero_btn_refresh, "setBackgroundResource", R.drawable.widget_hero_pill_bg);
            rv.setColorStateList(R.id.hero_btn_refresh, "setBackgroundTintList", ColorStateList.valueOf(theme.statusBg));
        } else {
            int pillRes = theme.dark ? R.drawable.widget_hero_pill_bg : R.drawable.widget_hero_pill_bg_light;
            rv.setInt(R.id.hero_status_pill_bg, "setBackgroundResource", pillRes);
            rv.setInt(R.id.hero_btn_refresh, "setBackgroundResource", pillRes);
        }
        rv.setInt(R.id.hero_status_dot, "setColorFilter", dotColor);
        rv.setTextViewText(R.id.hero_status_label, info.heroStatusLabel);
        rv.setTextColor(R.id.hero_status_label, theme.skyaccent);

        rv.setTextViewText(R.id.hero_title, info.name);
        rv.setTextColor(R.id.hero_title, theme.skyink);
        rv.setTextColor(R.id.hero_btn_refresh, theme.skyaccent);

        // Time & Course Code row
        if (info.mode == 3) {
            rv.setViewVisibility(R.id.hero_time_row, 8);
        } else {
            rv.setViewVisibility(R.id.hero_time_row, 0);
            String timeMeta = info.mode == 2 && !info.dayLabel.isEmpty()
                ? (info.dayLabel + " " + info.timeRange)
                : (info.timeRange + (info.code != null && !info.code.isEmpty() ? (" · " + info.code) : ""));
            rv.setTextViewText(R.id.hero_time_code, timeMeta);
            rv.setTextColor(R.id.hero_time_code, subInk);
            rv.setInt(R.id.hero_clock_icon, "setColorFilter", subInk);
        }

        // Room row
        if (info.room == null || info.room.trim().isEmpty()) {
            rv.setViewVisibility(R.id.hero_room_row, 8);
        } else {
            rv.setViewVisibility(R.id.hero_room_row, 0);
            rv.setTextViewText(R.id.hero_room, info.room.trim());
            rv.setTextColor(R.id.hero_room, subInk);
            rv.setInt(R.id.hero_pin_icon, "setColorFilter", subInk);
        }

        // Live countdown (Chronometer on API 24+ for live/upcoming today)
        rv.setTextColor(R.id.hero_countdown_prefix, theme.skyaccent);
        rv.setTextColor(R.id.hero_countdown_chrono, theme.skyaccent);
        rv.setTextColor(R.id.hero_countdown_text, theme.skyaccent);
        long now = System.currentTimeMillis();
        if (Build.VERSION.SDK_INT >= 24 && (info.mode == 0 || info.mode == 1) && info.targetMillis > now) {
            long base = SystemClock.elapsedRealtime() + (info.targetMillis - now);
            rv.setViewVisibility(R.id.hero_countdown_prefix, 0);
            rv.setTextViewText(R.id.hero_countdown_prefix, info.countdownPrefix);
            rv.setViewVisibility(R.id.hero_countdown_chrono, 0);
            rv.setViewVisibility(R.id.hero_countdown_text, 8);
            rv.setChronometerCountDown(R.id.hero_countdown_chrono, true);
            rv.setChronometer(R.id.hero_countdown_chrono, base, "%s", true);
        } else {
            rv.setViewVisibility(R.id.hero_countdown_prefix, 8);
            rv.setViewVisibility(R.id.hero_countdown_chrono, 8);
            rv.setViewVisibility(R.id.hero_countdown_text, 0);
            String text = info.mode == 3 ? "แตะเพื่อเพิ่มตารางเรียนใน Chrono" : info.countdown;
            if (info.mode == 2) {
                ChronoWidgetDataHelper.ExamCountdownInfo ex = ChronoWidgetDataHelper.computeNextExamInfo(context);
                if (ex.hasExam && ex.daysRemaining <= 14) {
                    text = "สอบอีก " + ex.countNum + " " + (ex.daysRemaining >= 1 ? "วัน" : ex.countUnit) + " · " + info.countdown;
                }
            }
            rv.setTextViewText(R.id.hero_countdown_text, text);
        }

        // Progress bar during active class
        if (info.mode == 0) {
            rv.setViewVisibility(R.id.hero_progress, 0);
            rv.setProgressBar(R.id.hero_progress, 100, info.progressPercent, false);
            if (Build.VERSION.SDK_INT >= 31) {
                rv.setColorStateList(R.id.hero_progress, "setProgressTintList", ColorStateList.valueOf(theme.flag));
                rv.setColorStateList(R.id.hero_progress, "setProgressBackgroundTintList", ColorStateList.valueOf(Color.argb(0x40, Color.red(theme.skyink), Color.green(theme.skyink), Color.blue(theme.skyink))));
            }
        } else {
            rv.setViewVisibility(R.id.hero_progress, 8);
        }

        // Click handlers
        int reqBase = appWidgetId * 100;
        Intent refreshIntent = new Intent(context, ChronoHeroWidgetProvider.class);
        refreshIntent.setAction(ACTION_HERO_REFRESH);
        rv.setOnClickPendingIntent(R.id.hero_btn_refresh, PendingIntent.getBroadcast(context, reqBase + 61, refreshIntent, pendingFlags(true)));

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        openIntent.putExtra("open_tab", "today");
        PendingIntent openPi = PendingIntent.getActivity(context, reqBase + 62, openIntent, pendingFlags(true));
        rv.setOnClickPendingIntent(R.id.hero_root, openPi);
        rv.setOnClickPendingIntent(R.id.hero_bg_image, openPi);
        rv.setOnClickPendingIntent(R.id.hero_content, openPi);

        mgr.updateAppWidget(appWidgetId, rv);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager mgr, int appWidgetId, Bundle newOptions) {
        super.onAppWidgetOptionsChanged(context, mgr, appWidgetId, newOptions);
        updateSingleWidget(context, mgr, appWidgetId);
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
        if (ACTION_HERO_REFRESH.equals(action)
            || ACTION_HERO_TICK.equals(action)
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
        scheduleNextTick(context);
    }
}
