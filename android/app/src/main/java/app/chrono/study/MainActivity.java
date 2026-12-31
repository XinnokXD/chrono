package app.chrono.study;

import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.DisplayCutout;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private String pendingTab = null;
    private ChronoGoogleDrivePlugin authPlugin = null;
    private ActivityResultLauncher<IntentSenderRequest> googleAuthLauncher;
    private boolean bridgeBound = false;
    private volatile String safeInsets = "[0,0,0,0]";

    public class ChronoNativeBridge {
        @JavascriptInterface
        public void setSystemBars(final String bgHex, final boolean isDark) {
            // In true edge-to-edge mode bars stay transparent; only update icon luminance cleanly!
            runOnUiThread(() -> applySystemIcons(isDark));
        }
    }

    public class ChronoDeviceBridge {
        @JavascriptInterface
        public float fontScale() {
            return getResources().getConfiguration().fontScale;
        }

        @JavascriptInterface
        public boolean nightMode() {
            return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK)
                == Configuration.UI_MODE_NIGHT_YES;
        }

        @JavascriptInterface
        public void feedback() {
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().performHapticFeedback(HapticFeedbackConstants.CLOCK_TICK);
                }
            });
        }

        @JavascriptInterface
        public String insets() {
            return safeInsets;
        }

        @JavascriptInterface
        public void icons(final boolean dark) {
            runOnUiThread(() -> applySystemIcons(dark));
        }

        @JavascriptInterface
        public void saveLaunchTheme(final String bgHex, final boolean dark) {
            try {
                if (bgHex == null || bgHex.trim().isEmpty()) return;
                int parsed = Color.parseColor(bgHex.trim());
                getSharedPreferences("ChronoLaunchTheme", MODE_PRIVATE)
                    .edit()
                    .putInt("bgColor", parsed)
                    .putBoolean("isDark", dark)
                    .apply();
                runOnUiThread(() -> applyLaunchBackground(parsed, dark));
            } catch (Exception ignored) {
            }
        }
    }

    private void applyLaunchBackground(int bgColor, boolean dark) {
        try {
            Window window = getWindow();
            if (window != null) {
                window.setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(bgColor));
            }
            View contentRoot = findViewById(android.R.id.content);
            if (contentRoot != null) {
                contentRoot.setBackgroundColor(bgColor);
            }
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().setBackgroundColor(bgColor);
            }
            applySystemIcons(dark);
        } catch (Exception ignored) {
        }
    }

    private int getSavedLaunchBg() {
        return getSharedPreferences("ChronoLaunchTheme", MODE_PRIVATE)
            .getInt("bgColor", Color.parseColor("#071116"));
    }

    private boolean getSavedLaunchDark() {
        return getSharedPreferences("ChronoLaunchTheme", MODE_PRIVATE)
            .getBoolean("isDark", true);
    }

    public void setAuthPlugin(ChronoGoogleDrivePlugin plugin) {
        this.authPlugin = plugin;
    }

    public void launchGoogleAuth(IntentSenderRequest request) {
        if (googleAuthLauncher != null) {
            googleAuthLauncher.launch(request);
        }
    }

    private void applySystemIcons(boolean dark) {
        try {
            Window window = getWindow();
            if (window == null) return;
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= 29) {
                window.setStatusBarContrastEnforced(false);
                window.setNavigationBarContrastEnforced(false);
            }
            View decor = window.getDecorView();
            WindowInsetsControllerCompat controller = new WindowInsetsControllerCompat(window, decor);
            controller.setAppearanceLightStatusBars(!dark);
            controller.setAppearanceLightNavigationBars(!dark);
        } catch (Exception ignored) {
        }
    }

    // True Edge-to-Edge (ported from Chrono Lab v0.5.1):
    // Both status and navigation bars stay transparent so WebView renders full-bleed
    // and theme Circular Reveal sweeps seamlessly from top edge to bottom edge with 0ms lag.
    private void setupEdgeToEdge() {
        try {
            Window window = getWindow();
            if (window == null) return;
            window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
            if (Build.VERSION.SDK_INT >= 30) {
                window.setDecorFitsSystemWindows(false);
            } else {
                window.getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                );
            }
            if (Build.VERSION.SDK_INT >= 28) {
                WindowManager.LayoutParams params = window.getAttributes();
                params.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
                window.setAttributes(params);
                window.setNavigationBarDividerColor(Color.TRANSPARENT);
            }
            window.setStatusBarColor(Color.TRANSPARENT);
            window.setNavigationBarColor(Color.TRANSPARENT);
            if (Build.VERSION.SDK_INT >= 29) {
                window.setStatusBarContrastEnforced(false);
                window.setNavigationBarContrastEnforced(false);
            }
            applyLaunchBackground(getSavedLaunchBg(), getSavedLaunchDark());

            final View contentRoot = findViewById(android.R.id.content);
            if (contentRoot != null) {
                contentRoot.setOnApplyWindowInsetsListener((view, insets) -> {
                    int left, top, right, bottom, keyboard = 0;
                    if (Build.VERSION.SDK_INT >= 30) {
                        android.graphics.Insets bars = insets.getInsets(
                            WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()
                        );
                        left = bars.left;
                        top = bars.top;
                        right = bars.right;
                        bottom = bars.bottom;
                        int ime = insets.getInsets(WindowInsets.Type.ime()).bottom;
                        if (ime > bottom) {
                            keyboard = ime;
                            bottom = 0;
                        }
                    } else {
                        left = insets.getSystemWindowInsetLeft();
                        top = insets.getSystemWindowInsetTop();
                        right = insets.getSystemWindowInsetRight();
                        bottom = insets.getSystemWindowInsetBottom();
                        if (bottom > insets.getStableInsetBottom()) {
                            keyboard = bottom;
                            bottom = 0;
                        }
                        if (Build.VERSION.SDK_INT >= 28 && insets.getDisplayCutout() != null) {
                            DisplayCutout cutout = insets.getDisplayCutout();
                            left = Math.max(left, cutout.getSafeInsetLeft());
                            right = Math.max(right, cutout.getSafeInsetRight());
                            top = Math.max(top, cutout.getSafeInsetTop());
                            bottom = Math.max(bottom, cutout.getSafeInsetBottom());
                        }
                    }
                    if (view.getPaddingBottom() != keyboard) {
                        view.setPadding(0, 0, 0, keyboard);
                    }
                    String next = "[" + left + "," + top + "," + right + "," + bottom + "]";
                    if (!next.equals(safeInsets)) {
                        safeInsets = next;
                    }
                    sendInsetsToWeb();
                    return Build.VERSION.SDK_INT >= 30 ? WindowInsets.CONSUMED : insets.consumeSystemWindowInsets();
                });
                contentRoot.requestApplyInsets();
            }
        } catch (Exception ignored) {
        }
    }

    private void sendInsetsToWeb() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final WebView webView = getBridge().getWebView();
        final String payload = safeInsets;
        webView.post(() -> webView.evaluateJavascript(
            "window.labInsets && window.labInsets(" + payload + ");", null
        ));
    }

    private void captureTabExtra(Intent intent) {
        if (intent == null) return;
        String tab = intent.getStringExtra("open_tab");
        if ("today".equals(tab) || "schedule".equals(tab) || "tasks".equals(tab)
            || "tasks_add".equals(tab) || "focus".equals(tab) || "settings".equals(tab)) {
            this.pendingTab = tab;
            intent.removeExtra("open_tab");
        }
    }

    private void dispatchPendingTab() {
        if (this.pendingTab == null || getBridge() == null) return;
        final String tab = this.pendingTab;
        this.pendingTab = null;
        final WebView webView = getBridge().getWebView();
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('chronoOpenTab',{detail:'" + tab + "'}));", null
            ));
        }
    }

    private void notifyWebViewResumed() {
        if (getBridge() == null) return;
        final WebView webView = getBridge().getWebView();
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('chronoAppResumed'));", null
            ));
        }
    }

    private void configureWebViewChrome() {
        if (getBridge() == null) return;
        final WebView webView = getBridge().getWebView();
        if (webView != null) {
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            webView.setScrollBarStyle(View.SCROLLBARS_INSIDE_OVERLAY);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            webView.setBackgroundColor(getSavedLaunchBg());
            if (!bridgeBound) {
                webView.addJavascriptInterface(new ChronoNativeBridge(), "ChronoNative");
                webView.addJavascriptInterface(new ChronoDeviceBridge(), "ChronoDevice");
                bridgeBound = true;
            }
            sendInsetsToWeb();
            webView.postDelayed(this::sendInsetsToWeb, 300);
        }
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        if (getBridge() != null && getBridge().getWebView() != null) {
            final WebView webView = getBridge().getWebView();
            webView.post(() -> webView.evaluateJavascript(
                "window.labSchemeChanged && window.labSchemeChanged();", null
            ));
        }
    }

    private static volatile MainActivity sInstance = null;

    public static void dispatchFocusAction(final String action) {
        final MainActivity act = sInstance;
        if (act == null || act.getBridge() == null || act.getBridge().getWebView() == null) return;
        final WebView webView = act.getBridge().getWebView();
        final String safeAction = action == null ? "" : action.replaceAll("[^a-zA-Z0-9_]", "");
        webView.post(() -> webView.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('chronoFocusAction',{detail:{action:'" + safeAction + "'}}));",
            null
        ));
    }

    public static void dispatchWidgetPinned(final String widgetType) {
        final MainActivity act = sInstance;
        if (act == null || act.getBridge() == null || act.getBridge().getWebView() == null) return;
        final WebView webView = act.getBridge().getWebView();
        final String safeType = widgetType == null ? "" : widgetType.replaceAll("[^a-zA-Z0-9_]", "");
        webView.post(() -> webView.evaluateJavascript(
            "window.dispatchEvent(new CustomEvent('chronoWidgetPinned',{detail:{widgetType:'" + safeType + "'}}));",
            null
        ));
    }

    private void requestHighRefreshRate() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        try {
            Window window = getWindow();
            if (window == null) return;
            android.view.Display display = Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                ? getDisplay()
                : getWindowManager().getDefaultDisplay();
            if (display == null) return;
            android.view.Display.Mode current = display.getMode();
            if (current == null) return;
            android.view.Display.Mode best = current;
            android.view.Display.Mode[] modes = display.getSupportedModes();
            if (modes != null) {
                for (android.view.Display.Mode m : modes) {
                    if (m.getPhysicalWidth() == current.getPhysicalWidth()
                        && m.getPhysicalHeight() == current.getPhysicalHeight()
                        && m.getRefreshRate() > best.getRefreshRate()) {
                        best = m;
                    }
                }
            }
            WindowManager.LayoutParams params = window.getAttributes();
            if (params.preferredDisplayModeId != best.getModeId()
                || Math.abs(params.preferredRefreshRate - best.getRefreshRate()) > 0.5f) {
                params.preferredDisplayModeId = best.getModeId();
                params.preferredRefreshRate = best.getRefreshRate();
                window.setAttributes(params);
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public void onCreate(Bundle bundle) {
        sInstance = this;
        googleAuthLauncher = registerForActivityResult(
            new ActivityResultContracts.StartIntentSenderForResult(),
            result -> {
                if (authPlugin != null) {
                    authPlugin.onAuthActivityResult(result.getResultCode(), result.getData());
                }
            }
        );
        registerPlugin(ChronoWidgetPlugin.class);
        registerPlugin(ChronoGoogleDrivePlugin.class);
        registerPlugin(ChronoFocusPlugin.class);
        registerPlugin(ChronoMediaPlugin.class);
        super.onCreate(bundle);
        requestHighRefreshRate();
        setupEdgeToEdge();
        configureWebViewChrome();
        captureTabExtra(getIntent());

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() == null || getBridge().getWebView() == null) {
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                    return;
                }
                final WebView webView = getBridge().getWebView();
                webView.evaluateJavascript(
                    "(function(){try{return Boolean(window.__chronoHandleBack && window.__chronoHandleBack());}catch(e){return false;}})();",
                    result -> {
                        if (!"true".equals(result)) {
                            runOnUiThread(() -> {
                                setEnabled(false);
                                getOnBackPressedDispatcher().onBackPressed();
                                setEnabled(true);
                            });
                        }
                    }
                );
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureTabExtra(intent);
        dispatchPendingTab();
    }

    @Override
    public void onResume() {
        super.onResume();
        sInstance = this;
        ChronoFocusService.notifyAppVisibility(this, true);
        requestHighRefreshRate();
        configureWebViewChrome();
        dispatchPendingTab();
        notifyWebViewResumed();
    }

    @Override
    public void onPause() {
        ChronoFocusService.notifyAppVisibility(this, false);
        super.onPause();
    }

    @Override
    public void onDestroy() {
        if (sInstance == this) sInstance = null;
        super.onDestroy();
    }
}
