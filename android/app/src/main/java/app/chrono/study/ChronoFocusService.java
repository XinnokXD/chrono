package app.chrono.study;

import android.animation.ValueAnimator;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.ClipDrawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.LayerDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.view.animation.DecelerateInterpolator;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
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

    private static final String PREFS_ISLAND = "ChronoIslandPrefs";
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
    private String shortTag = "โฟกัส";
    private int accentColor = Color.parseColor("#22d3ee");

    private WindowManager windowManager = null;
    private LinearLayout islandView = null;
    private WindowManager.LayoutParams islandParams = null;

    private LinearLayout compactRow = null;
    private View compactDot = null;
    private TextView compactTime = null;
    private TextView compactTag = null;

    private LinearLayout expandedBox = null;
    private View expDot = null;
    private TextView expTitle = null;
    private TextView expTime = null;
    private ProgressBar expProgress = null;
    private TextView expToggleBtn = null;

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

    private void setTitleAndShortTag(String rawTitle) {
        if (rawTitle != null && !rawTitle.trim().isEmpty()) {
            sessionTitle = rawTitle.trim();
        } else {
            sessionTitle = isBreak ? "เวลาพัก" : "โหมดโฟกัส";
        }
        // Extract concise course code (after bullet) when present so compact pill never clips awkwardly like "โหมดโฟกัส • 12"
        int dotIdx = sessionTitle.indexOf('•');
        if (dotIdx >= 0 && dotIdx + 1 < sessionTitle.length()) {
            String after = sessionTitle.substring(dotIdx + 1).trim();
            shortTag = after.length() > 10 ? after.substring(0, 10) : after;
        } else {
            shortTag = isBreak ? "พัก" : "โฟกัส";
        }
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
                setTitleAndShortTag(intent.getStringExtra("title"));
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
                setTitleAndShortTag(intent.getStringExtra("title"));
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

    private int dp(float v) {
        return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics()));
    }

    private GradientDrawable buildIslandBackground(boolean expanded) {
        GradientDrawable bg = new GradientDrawable();
        bg.setShape(GradientDrawable.RECTANGLE);
        bg.setCornerRadius(dp(expanded ? 26f : 99f));
        bg.setColor(Color.parseColor("#FA050609"));
        bg.setStroke(dp(1f), Color.parseColor("#2EFFFFFF"));
        return bg;
    }

    private void createIslandView() {
        if (windowManager == null || islandView != null) return;
        try {
            islandView = new LinearLayout(this);
            islandView.setOrientation(LinearLayout.VERTICAL);
            islandView.setGravity(Gravity.CENTER);
            islandView.setBackground(buildIslandBackground(false));
            if (Build.VERSION.SDK_INT >= 21) {
                islandView.setElevation(dp(14));
            }

            // 1) Compact iOS-like Dynamic Island Capsule (default)
            compactRow = new LinearLayout(this);
            compactRow.setOrientation(LinearLayout.HORIZONTAL);
            compactRow.setGravity(Gravity.CENTER_VERTICAL);
            compactRow.setPadding(dp(12), dp(6), dp(12), dp(6));

            compactDot = new View(this);
            GradientDrawable dotBg = new GradientDrawable();
            dotBg.setShape(GradientDrawable.OVAL);
            dotBg.setColor(accentColor);
            compactDot.setBackground(dotBg);
            LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dp(7), dp(7));
            dotLp.rightMargin = dp(7);
            compactRow.addView(compactDot, dotLp);

            compactTime = new TextView(this);
            compactTime.setTextColor(Color.WHITE);
            compactTime.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
            compactTime.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            compactTime.setIncludeFontPadding(false);
            compactRow.addView(compactTime);

            // Subtle spacer mimicking Dynamic Island camera-gap balance
            View gap = new View(this);
            LinearLayout.LayoutParams gapLp = new LinearLayout.LayoutParams(dp(14), dp(1));
            compactRow.addView(gap, gapLp);

            compactTag = new TextView(this);
            compactTag.setTextColor(Color.parseColor("#CBD5E1"));
            compactTag.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f);
            compactTag.setTypeface(Typeface.DEFAULT_BOLD);
            compactTag.setSingleLine(true);
            compactTag.setEllipsize(TextUtils.TruncateAt.END);
            compactTag.setIncludeFontPadding(false);
            compactTag.setMaxWidth(dp(76));
            compactRow.addView(compactTag);

            islandView.addView(compactRow);

            // 2) Expanded Dynamic Island Card (on tap)
            expandedBox = new LinearLayout(this);
            expandedBox.setOrientation(LinearLayout.VERTICAL);
            expandedBox.setPadding(dp(16), dp(12), dp(16), dp(12));
            expandedBox.setVisibility(View.GONE);
            expandedBox.setMinimumWidth(dp(236));

            LinearLayout expTop = new LinearLayout(this);
            expTop.setOrientation(LinearLayout.HORIZONTAL);
            expTop.setGravity(Gravity.CENTER_VERTICAL);

            LinearLayout expTitleWrap = new LinearLayout(this);
            expTitleWrap.setOrientation(LinearLayout.HORIZONTAL);
            expTitleWrap.setGravity(Gravity.CENTER_VERTICAL);
            LinearLayout.LayoutParams titleWrapLp = new LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f);
            titleWrapLp.rightMargin = dp(12);

            expDot = new View(this);
            GradientDrawable eDotBg = new GradientDrawable();
            eDotBg.setShape(GradientDrawable.OVAL);
            eDotBg.setColor(accentColor);
            expDot.setBackground(eDotBg);
            LinearLayout.LayoutParams eDotLp = new LinearLayout.LayoutParams(dp(8), dp(8));
            eDotLp.rightMargin = dp(7);
            expTitleWrap.addView(expDot, eDotLp);

            expTitle = new TextView(this);
            expTitle.setTextColor(Color.parseColor("#E2E8F0"));
            expTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f);
            expTitle.setTypeface(Typeface.DEFAULT_BOLD);
            expTitle.setSingleLine(true);
            expTitle.setEllipsize(TextUtils.TruncateAt.END);
            expTitleWrap.addView(expTitle);

            expTop.addView(expTitleWrap, titleWrapLp);

            expTime = new TextView(this);
            expTime.setTextColor(Color.WHITE);
            expTime.setTextSize(TypedValue.COMPLEX_UNIT_SP, 19f);
            expTime.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
            expTime.setIncludeFontPadding(false);
            expTop.addView(expTime);

            expandedBox.addView(expTop);

            // Thin live progress bar inside expanded island
            expProgress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
            expProgress.setMax(1000);
            GradientDrawable pTrack = new GradientDrawable();
            pTrack.setCornerRadius(dp(4));
            pTrack.setColor(Color.parseColor("#24FFFFFF"));
            GradientDrawable pFill = new GradientDrawable();
            pFill.setCornerRadius(dp(4));
            pFill.setColor(accentColor);
            LayerDrawable layers = new LayerDrawable(new android.graphics.drawable.Drawable[] {
                pTrack,
                new ClipDrawable(pFill, Gravity.START, ClipDrawable.HORIZONTAL)
            });
            layers.setId(0, android.R.id.background);
            layers.setId(1, android.R.id.progress);
            expProgress.setProgressDrawable(layers);
            LinearLayout.LayoutParams progLp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(4)
            );
            progLp.topMargin = dp(10);
            progLp.bottomMargin = dp(10);
            expandedBox.addView(expProgress, progLp);

            // Balanced action buttons row
            LinearLayout btnRow = new LinearLayout(this);
            btnRow.setOrientation(LinearLayout.HORIZONTAL);
            btnRow.setGravity(Gravity.CENTER_VERTICAL);

            expToggleBtn = makeIslandChip("พักเวลา", Color.parseColor("#24FFFFFF"), Color.WHITE);
            LinearLayout.LayoutParams toggleLp = new LinearLayout.LayoutParams(0, dp(32), 1f);
            toggleLp.rightMargin = dp(7);
            expToggleBtn.setOnClickListener(v -> {
                Intent i = new Intent(this, ChronoFocusService.class);
                i.setAction(ACTION_TOGGLE);
                startService(i);
            });

            int openTint = Color.argb(215, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor));
            TextView openBtn = makeIslandChip("เปิดแอป", openTint, Color.parseColor("#0A0B0E"));
            LinearLayout.LayoutParams openLp = new LinearLayout.LayoutParams(0, dp(32), 1f);
            openLp.rightMargin = dp(7);
            openBtn.setOnClickListener(v -> {
                islandExpanded = false;
                Intent open = new Intent(this, MainActivity.class);
                open.putExtra("open_tab", "focus");
                open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                startActivity(open);
            });

            TextView closeBtn = makeIslandChip("✕", Color.parseColor("#2CF43F5E"), Color.parseColor("#FDA4AF"));
            LinearLayout.LayoutParams closeLp = new LinearLayout.LayoutParams(dp(34), dp(32));
            closeBtn.setOnClickListener(v -> {
                islandExpanded = false;
                islandEnabled = false;
                removeIslandView();
            });

            btnRow.addView(expToggleBtn, toggleLp);
            btnRow.addView(openBtn, openLp);
            btnRow.addView(closeBtn, closeLp);
            expandedBox.addView(btnRow);

            islandView.addView(expandedBox);

            int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

            SharedPreferences sp = getSharedPreferences(PREFS_ISLAND, MODE_PRIVATE);
            int savedX = sp.getInt("x", 0);
            int savedY = sp.getInt("y", dp(8));

            islandParams = new WindowManager.LayoutParams(
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.WRAP_CONTENT,
                type,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                    | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                    | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
                    | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                PixelFormat.TRANSLUCENT
            );
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                islandParams.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            }
            islandParams.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
            islandParams.x = savedX;
            islandParams.y = savedY;

            // Tap to expand/collapse with smooth pop; drag freely to match camera cutout or preferred spot
            islandView.setOnTouchListener(new View.OnTouchListener() {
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
                                islandParams.y = Math.max(dp(2), startY + dy);
                                try {
                                    windowManager.updateViewLayout(islandView, islandParams);
                                } catch (Exception ignored) {
                                }
                            }
                            return true;
                        case MotionEvent.ACTION_UP:
                            if (moved) {
                                getSharedPreferences(PREFS_ISLAND, MODE_PRIVATE)
                                    .edit()
                                    .putInt("x", islandParams.x)
                                    .putInt("y", islandParams.y)
                                    .apply();
                            } else {
                                toggleIslandExpanded();
                            }
                            return true;
                    }
                    return false;
                }
            });

            windowManager.addView(islandView, islandParams);
        } catch (Exception ignored) {
            islandView = null;
        }
    }

    private void toggleIslandExpanded() {
        islandExpanded = !islandExpanded;
        updateIslandContents();
        if (islandView != null) {
            islandView.setScaleX(0.92f);
            islandView.setScaleY(0.92f);
            islandView.animate()
                .scaleX(1f)
                .scaleY(1f)
                .setDuration(190)
                .setInterpolator(new DecelerateInterpolator())
                .start();
        }
    }

    private TextView makeIslandChip(String label, int bgColor, int textColor) {
        TextView tv = new TextView(this);
        tv.setText(label);
        tv.setTextColor(textColor);
        tv.setGravity(Gravity.CENTER);
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setSingleLine(true);
        GradientDrawable gd = new GradientDrawable();
        gd.setCornerRadius(dp(16));
        gd.setColor(bgColor);
        tv.setBackground(gd);
        return tv;
    }

    private void updateIslandContents() {
        if (islandView == null) return;
        String clockStr = formatClock(remainingMs);
        int dotColor = isRunning ? accentColor : Color.parseColor("#94A3B8");

        islandView.setBackground(buildIslandBackground(islandExpanded));

        if (compactRow != null) {
            compactRow.setVisibility(islandExpanded ? View.GONE : View.VISIBLE);
        }
        if (expandedBox != null) {
            expandedBox.setVisibility(islandExpanded ? View.VISIBLE : View.GONE);
        }

        if (compactTime != null) {
            compactTime.setText(clockStr);
            compactTime.setAlpha(isRunning ? 1f : 0.72f);
        }
        if (compactTag != null) {
            compactTag.setText(isRunning ? shortTag : "หยุดพัก");
        }
        if (compactDot != null && compactDot.getBackground() instanceof GradientDrawable) {
            ((GradientDrawable) compactDot.getBackground()).setColor(dotColor);
        }

        if (expTitle != null) {
            expTitle.setText(isRunning ? sessionTitle : (sessionTitle + " (พัก)"));
        }
        if (expTime != null) {
            expTime.setText(clockStr);
            expTime.setAlpha(isRunning ? 1f : 0.75f);
        }
        if (expDot != null && expDot.getBackground() instanceof GradientDrawable) {
            ((GradientDrawable) expDot.getBackground()).setColor(dotColor);
        }
        if (expProgress != null) {
            int pct = totalMs > 0 ? (int) Math.max(0, Math.min(1000, Math.round((remainingMs * 1000.0) / totalMs))) : 0;
            expProgress.setProgress(pct);
            if (expProgress.getProgressDrawable() instanceof LayerDrawable) {
                LayerDrawable ld = (LayerDrawable) expProgress.getProgressDrawable();
                android.graphics.drawable.Drawable prog = ld.findDrawableByLayerId(android.R.id.progress);
                if (prog instanceof ClipDrawable && Build.VERSION.SDK_INT >= 23) {
                    android.graphics.drawable.Drawable inner = ((ClipDrawable) prog).getDrawable();
                    if (inner instanceof GradientDrawable) {
                        ((GradientDrawable) inner).setColor(accentColor);
                    }
                }
            }
        }
        if (expToggleBtn != null) {
            expToggleBtn.setText(isRunning ? "พักเวลา" : "ทำต่อ");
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
