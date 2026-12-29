package app.chrono.study;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

public class ChronoFocusService extends Service {
    public static final String CHANNEL_ID = "chrono_focus_live_v1";
    public static final int NOTIF_ID = 202801;

    public static final String ACTION_START = "app.chrono.study.focus.START";
    public static final String ACTION_PAUSE = "app.chrono.study.focus.PAUSE";
    public static final String ACTION_STOP = "app.chrono.study.focus.STOP";
    public static final String ACTION_TOGGLE = "app.chrono.study.focus.TOGGLE";
    public static final String ACTION_SET_ISLAND = "app.chrono.study.focus.SET_ISLAND";
    public static final String ACTION_APP_VISIBILITY = "app.chrono.study.focus.APP_VISIBILITY";

    private static volatile boolean sAppInForeground = true;
    private static volatile boolean sServiceRunning = false;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private long endAtMs = 0L;
    private long remainingMs = 0L;
    private long totalMs = 25 * 60 * 1000L;
    private boolean isRunning = false;
    private boolean isBreak = false;
    private boolean islandEnabled = false;
    private boolean islandExpanded = false;
    private String sessionTitle = "โหมดโฟกัส";
    private int accentColor = Color.parseColor("#22d3ee");

    private WindowManager windowManager = null;
    private View islandView = null;
    private WindowManager.LayoutParams islandParams = null;
    private View islandDotView = null;
    private TextView islandTimeView = null;
    private TextView islandTitleView = null;
    private LinearLayout islandControlsRow = null;
    private TextView islandToggleBtn = null;

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!sServiceRunning) return;
            if (isRunning) {
                long left = endAtMs - System.currentTimeMillis();
                if (left <= 0L) {
                    remainingMs = 0L;
                    isRunning = false;
                    MainActivity.dispatchFocusAction("complete");
                    updateNotification();
                    refreshIslandVisibilityAndText();
                    handler.postDelayed(() -> {
                        if (!isRunning) stopSelfCleanly();
                    }, 1500);
                    return;
                }
                remainingMs = left;
                refreshIslandVisibilityAndText();
                handler.postDelayed(this, 1000L);
            }
        }
    };

    public static void notifyAppVisibility(Context ctx, boolean inForeground) {
        sAppInForeground = inForeground;
        if (!sServiceRunning || ctx == null) return;
        try {
            Intent i = new Intent(ctx, ChronoFocusService.class);
            i.setAction(ACTION_APP_VISIBILITY);
            i.putExtra("inForeground", inForeground);
            ctx.startService(i);
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        sServiceRunning = true;
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        ensureChannel();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) return START_NOT_STICKY;
        String action = intent.getAction();
        if (action == null) return START_NOT_STICKY;

        switch (action) {
            case ACTION_START:
                endAtMs = intent.getLongExtra("endAt", System.currentTimeMillis() + 25 * 60 * 1000L);
                remainingMs = Math.max(0L, intent.getLongExtra("remainingMs", endAtMs - System.currentTimeMillis()));
                totalMs = Math.max(1000L, intent.getLongExtra("totalMs", 25 * 60 * 1000L));
                isBreak = intent.getBooleanExtra("isBreak", false);
                islandEnabled = intent.getBooleanExtra("islandEnabled", false);
                String tStart = intent.getStringExtra("title");
                if (tStart != null && !tStart.isEmpty()) sessionTitle = tStart;
                accentColor = parseColorSafe(intent.getStringExtra("accentColor"), isBreak ? "#34d399" : "#22d3ee");
                isRunning = true;
                startForegroundCompat(buildNotification());
                handler.removeCallbacks(tickRunnable);
                handler.post(tickRunnable);
                refreshIslandVisibilityAndText();
                break;

            case ACTION_PAUSE:
                remainingMs = Math.max(0L, intent.getLongExtra("remainingMs", remainingMs));
                totalMs = Math.max(1000L, intent.getLongExtra("totalMs", totalMs));
                isBreak = intent.getBooleanExtra("isBreak", isBreak);
                islandEnabled = intent.getBooleanExtra("islandEnabled", islandEnabled);
                String tPause = intent.getStringExtra("title");
                if (tPause != null && !tPause.isEmpty()) sessionTitle = tPause;
                accentColor = parseColorSafe(intent.getStringExtra("accentColor"), isBreak ? "#34d399" : "#22d3ee");
                isRunning = false;
                endAtMs = 0L;
                handler.removeCallbacks(tickRunnable);
                startForegroundCompat(buildNotification());
                refreshIslandVisibilityAndText();
                break;

            case ACTION_TOGGLE:
                if (isRunning) {
                    remainingMs = Math.max(1000L, endAtMs - System.currentTimeMillis());
                    endAtMs = 0L;
                    isRunning = false;
                    handler.removeCallbacks(tickRunnable);
                } else if (remainingMs > 0L) {
                    endAtMs = System.currentTimeMillis() + remainingMs;
                    isRunning = true;
                    handler.removeCallbacks(tickRunnable);
                    handler.post(tickRunnable);
                }
                MainActivity.dispatchFocusAction("toggle");
                updateNotification();
                refreshIslandVisibilityAndText();
                break;

            case ACTION_SET_ISLAND:
                islandEnabled = intent.getBooleanExtra("enabled", false);
                refreshIslandVisibilityAndText();
                break;

            case ACTION_APP_VISIBILITY:
                sAppInForeground = intent.getBooleanExtra("inForeground", true);
                refreshIslandVisibilityAndText();
                break;

            case ACTION_STOP:
                if (intent.getBooleanExtra("fromUser", false)) {
                    MainActivity.dispatchFocusAction("stop");
                }
                stopSelfCleanly();
                return START_NOT_STICKY;
        }
        return START_STICKY;
    }

    private void startForegroundCompat(Notification notif) {
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
            } else {
                startForeground(NOTIF_ID, notif);
            }
        } catch (Exception e) {
            try {
                startForeground(NOTIF_ID, notif);
            } catch (Exception ignored) {
            }
        }
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "จับเวลาโฟกัส (Live Timer)",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("แสดงเวลานับถอยหลังสดบนแถบสถานะและหน้าจอล็อกขณะกำลังโฟกัส");
            ch.setShowBadge(false);
            ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.putExtra("open_tab", "focus");
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openPi = PendingIntent.getActivity(
            this, 101, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent toggleIntent = new Intent(this, ChronoFocusService.class);
        toggleIntent.setAction(ACTION_TOGGLE);
        PendingIntent togglePi = PendingIntent.getService(
            this, 102, toggleIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(this, ChronoFocusService.class);
        stopIntent.setAction(ACTION_STOP);
        stopIntent.putExtra("fromUser", true);
        PendingIntent stopPi = PendingIntent.getService(
            this, 103, stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder b = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_chrono)
            .setContentTitle(sessionTitle)
            .setContentText(isRunning ? "กำลังเดินเวลา • แตะเพื่อกลับหน้าโฟกัส" : ("หยุดชั่วคราว (" + formatClock(remainingMs) + ")"))
            .setColor(accentColor)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(openPi)
            .addAction(0, isRunning ? "หยุดชั่วคราว" : "ทำต่อ", togglePi)
            .addAction(0, "หยุด", stopPi);

        if (isRunning && endAtMs > System.currentTimeMillis()) {
            b.setShowWhen(true)
                .setWhen(endAtMs)
                .setUsesChronometer(true);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                b.setChronometerCountDown(true);
            }
        } else {
            b.setShowWhen(false).setUsesChronometer(false);
        }

        return b.build();
    }

    private void updateNotification() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIF_ID, buildNotification());
            }
        } catch (Exception ignored) {
        }
    }

    private boolean canDrawOverlay() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return true;
        return Settings.canDrawOverlays(this);
    }

    private void refreshIslandVisibilityAndText() {
        boolean shouldShow = islandEnabled && !sAppInForeground && canDrawOverlay() && (isRunning || remainingMs > 0L);
        if (!shouldShow) {
            removeIslandView();
            return;
        }
        if (islandView == null) {
            createIslandView();
        }
        updateIslandContents();
    }

    private int dp(int v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private void createIslandView() {
        if (windowManager == null || islandView != null) return;
        try {
            LinearLayout root = new LinearLayout(this);
            root.setOrientation(LinearLayout.VERTICAL);
            root.setGravity(Gravity.CENTER_HORIZONTAL);
            root.setPadding(dp(14), dp(8), dp(14), dp(8));

            GradientDrawable bg = new GradientDrawable();
            bg.setShape(GradientDrawable.RECTANGLE);
            bg.setCornerRadius(dp(24));
            bg.setColor(Color.parseColor("#F0090B12"));
            bg.setStroke(dp(1), Color.argb(120, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)));
            root.setBackground(bg);
            if (Build.VERSION.SDK_INT >= 21) {
                root.setElevation(dp(10));
            }

            // Compact top pill row (Dot + Time + Title)
            LinearLayout topRow = new LinearLayout(this);
            topRow.setOrientation(LinearLayout.HORIZONTAL);
            topRow.setGravity(Gravity.CENTER_VERTICAL);

            islandDotView = new View(this);
            GradientDrawable dotBg = new GradientDrawable();
            dotBg.setShape(GradientDrawable.OVAL);
            dotBg.setColor(accentColor);
            islandDotView.setBackground(dotBg);
            LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dp(8), dp(8));
            dotLp.rightMargin = dp(8);
            topRow.addView(islandDotView, dotLp);

            islandTimeView = new TextView(this);
            islandTimeView.setTextColor(Color.WHITE);
            islandTimeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            islandTimeView.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            topRow.addView(islandTimeView);

            islandTitleView = new TextView(this);
            islandTitleView.setTextColor(Color.parseColor("#C7D0DC"));
            islandTitleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
            islandTitleView.setSingleLine(true);
            islandTitleView.setMaxWidth(dp(116));
            LinearLayout.LayoutParams titleLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
            );
            titleLp.leftMargin = dp(8);
            topRow.addView(islandTitleView, titleLp);

            root.addView(topRow);

            // Expandable quick action row (shown when user taps the pill)
            islandControlsRow = new LinearLayout(this);
            islandControlsRow.setOrientation(LinearLayout.HORIZONTAL);
            islandControlsRow.setGravity(Gravity.CENTER);
            LinearLayout.LayoutParams ctrlLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
            );
            ctrlLp.topMargin = dp(7);
            islandControlsRow.setVisibility(View.GONE);

            islandToggleBtn = makeIslandChip("พัก", Color.parseColor("#22FFFFFF"), Color.WHITE);
            islandToggleBtn.setOnClickListener(v -> {
                Intent i = new Intent(this, ChronoFocusService.class);
                i.setAction(ACTION_TOGGLE);
                startService(i);
            });

            TextView openBtn = makeIslandChip("เปิดแอป", Color.argb(65, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor)), Color.WHITE);
            openBtn.setOnClickListener(v -> {
                Intent open = new Intent(this, MainActivity.class);
                open.putExtra("open_tab", "focus");
                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                startActivity(open);
            });

            TextView closeBtn = makeIslandChip("✕", Color.parseColor("#30F43F5E"), Color.parseColor("#FDA4AF"));
            closeBtn.setOnClickListener(v -> {
                islandExpanded = false;
                islandEnabled = false;
                removeIslandView();
            });

            LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT
            );
            bLp.rightMargin = dp(6);
            islandControlsRow.addView(islandToggleBtn, bLp);
            islandControlsRow.addView(openBtn, bLp);
            islandControlsRow.addView(closeBtn);
            root.addView(islandControlsRow, ctrlLp);

            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

            islandParams = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                    | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                    | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                PixelFormat.TRANSLUCENT
            );
            islandParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
            islandParams.x = 0;
            islandParams.y = dp(10);

            // Tap to expand/collapse; drag to reposition anywhere freely
            root.setOnTouchListener(new View.OnTouchListener() {
                private int startX, startY;
                private float downRawX, downRawY;
                private boolean moved;

                @Override
                public boolean onTouch(View v, MotionEvent ev) {
                    switch (ev.getActionMasked()) {
                        case MotionEvent.ACTION_DOWN:
                            startX = islandParams.x;
                            startY = islandParams.y;
                            downRawX = ev.getRawX();
                            downRawY = ev.getRawY();
                            moved = false;
                            return true;
                        case MotionEvent.ACTION_MOVE:
                            int dx = Math.round(ev.getRawX() - downRawX);
                            int dy = Math.round(ev.getRawY() - downRawY);
                            if (Math.abs(dx) > dp(6) || Math.abs(dy) > dp(6)) {
                                moved = true;
                                islandParams.x = startX + dx;
                                islandParams.y = Math.max(dp(4), startY + dy);
                                try {
                                    windowManager.updateViewLayout(islandView, islandParams);
                                } catch (Exception ignored) {
                                }
                            }
                            return true;
                        case MotionEvent.ACTION_UP:
                            if (!moved) {
                                islandExpanded = !islandExpanded;
                                updateIslandContents();
                            }
                            return true;
                    }
                    return false;
                }
            });

            windowManager.addView(root, islandParams);
            islandView = root;
        } catch (Exception ignored) {
            islandView = null;
        }
    }

    private TextView makeIslandChip(String label, int bgColor, int textColor) {
        TextView tv = new TextView(this);
        tv.setText(label);
        tv.setTextColor(textColor);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setPadding(dp(10), dp(4), dp(10), dp(4));
        GradientDrawable gd = new GradientDrawable();
        gd.setCornerRadius(dp(12));
        gd.setColor(bgColor);
        tv.setBackground(gd);
        return tv;
    }

    private void updateIslandContents() {
        if (islandView == null) return;
        if (islandTimeView != null) {
            islandTimeView.setText(formatClock(remainingMs));
            islandTimeView.setAlpha(isRunning ? 1.0f : 0.72f);
        }
        if (islandTitleView != null) {
            islandTitleView.setText(isRunning ? sessionTitle : "หยุดพัก");
        }
        if (islandDotView != null && islandDotView.getBackground() instanceof GradientDrawable) {
            ((GradientDrawable) islandDotView.getBackground()).setColor(isRunning ? accentColor : Color.parseColor("#94A3B8"));
        }
        if (islandToggleBtn != null) {
            islandToggleBtn.setText(isRunning ? "พัก" : "ทำต่อ");
        }
        if (islandControlsRow != null) {
            islandControlsRow.setVisibility(islandExpanded ? View.VISIBLE : View.GONE);
        }
    }

    private void removeIslandView() {
        if (islandView != null && windowManager != null) {
            try {
                windowManager.removeView(islandView);
            } catch (Exception ignored) {
            }
        }
        islandView = null;
        islandExpanded = false;
    }

    private void stopSelfCleanly() {
        sServiceRunning = false;
        isRunning = false;
        handler.removeCallbacks(tickRunnable);
        removeIslandView();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
        } catch (Exception ignored) {
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        sServiceRunning = false;
        handler.removeCallbacks(tickRunnable);
        removeIslandView();
        super.onDestroy();
    }

    private String formatClock(long ms) {
        long totalSec = Math.max(0L, (ms + 999L) / 1000L);
        long m = totalSec / 60L;
        long s = totalSec % 60L;
        return String.format("%02d:%02d", m, s);
    }

    private int parseColorSafe(String hex, String fallback) {
        try {
            if (hex != null && !hex.trim().isEmpty()) return Color.parseColor(hex.trim());
        } catch (Exception ignored) {
        }
        return Color.parseColor(fallback);
    }
}
