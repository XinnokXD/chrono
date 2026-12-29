package app.chrono.study;

import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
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

    public class ChronoNativeBridge {
        @JavascriptInterface
        public void setSystemBars(final String bgHex, final boolean isDark) {
            runOnUiThread(() -> {
                try {
                    Window window = getWindow();
                    if (window == null) return;
                    int color = Color.parseColor(bgHex);
                    window.setStatusBarColor(color);
                    window.setNavigationBarColor(color);
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        window.setNavigationBarContrastEnforced(false);
                        window.setStatusBarContrastEnforced(false);
                    }
                    View decor = window.getDecorView();
                    WindowInsetsControllerCompat controller = new WindowInsetsControllerCompat(window, decor);
                    controller.setAppearanceLightStatusBars(!isDark);
                    controller.setAppearanceLightNavigationBars(!isDark);
                } catch (Exception ignored) {
                }
            });
        }
    }

    public void setAuthPlugin(ChronoGoogleDrivePlugin plugin) {
        this.authPlugin = plugin;
    }

    public void launchGoogleAuth(IntentSenderRequest request) {
        if (googleAuthLauncher != null) {
            googleAuthLauncher.launch(request);
        }
    }

    private void captureTabExtra(Intent intent) {
        if (intent == null) {
            return;
        }
        String tab = intent.getStringExtra("open_tab");
        if ("today".equals(tab) || "schedule".equals(tab) || "tasks".equals(tab)
            || "tasks_add".equals(tab) || "focus".equals(tab) || "settings".equals(tab)) {
            this.pendingTab = tab;
            intent.removeExtra("open_tab");
        }
    }

    private void dispatchPendingTab() {
        if (this.pendingTab == null || getBridge() == null) {
            return;
        }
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
        if (getBridge() == null) {
            return;
        }
        final WebView webView = getBridge().getWebView();
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('chronoAppResumed'));", null
            ));
        }
    }

    private void configureWebViewChrome() {
        if (getBridge() == null) {
            return;
        }
        final WebView webView = getBridge().getWebView();
        if (webView != null) {
            webView.setVerticalScrollBarEnabled(false);
            webView.setHorizontalScrollBarEnabled(false);
            webView.setScrollBarStyle(View.SCROLLBARS_INSIDE_OVERLAY);
            webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
            if (!bridgeBound) {
                webView.addJavascriptInterface(new ChronoNativeBridge(), "ChronoNative");
                bridgeBound = true;
            }
        }
    }

    @Override
    public void onCreate(Bundle bundle) {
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
        super.onCreate(bundle);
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
        configureWebViewChrome();
        dispatchPendingTab();
        notifyWebViewResumed();
    }
}
