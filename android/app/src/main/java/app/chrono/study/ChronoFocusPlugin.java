package app.chrono.study;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ChronoFocus")
public class ChronoFocusPlugin extends Plugin {

    @PluginMethod
    public void startFocusTimer(PluginCall call) {
        Context ctx = getContext();
        Intent i = new Intent(ctx, ChronoFocusService.class);
        i.setAction(ChronoFocusService.ACTION_START);
        long endAt = call.getLong("endAt", System.currentTimeMillis() + 25 * 60 * 1000L);
        long remMs = call.getLong("remainingMs", Math.max(0L, endAt - System.currentTimeMillis()));
        long totalMs = call.getLong("totalMs", 25 * 60 * 1000L);
        i.putExtra("endAt", endAt);
        i.putExtra("remainingMs", remMs);
        i.putExtra("totalMs", totalMs);
        i.putExtra("isBreak", Boolean.TRUE.equals(call.getBoolean("isBreak", false)));
        i.putExtra("islandEnabled", Boolean.TRUE.equals(call.getBoolean("islandEnabled", false)));
        i.putExtra("title", call.getString("title", "โหมดโฟกัส"));
        i.putExtra("accentColor", call.getString("accentColor", "#22d3ee"));
        try {
            ContextCompat.startForegroundService(ctx, i);
            call.resolve(new JSObject().put("started", true));
        } catch (Exception e) {
            call.resolve(new JSObject().put("started", false).put("error", e.getMessage()));
        }
    }

    @PluginMethod
    public void pauseFocusTimer(PluginCall call) {
        Context ctx = getContext();
        Intent i = new Intent(ctx, ChronoFocusService.class);
        i.setAction(ChronoFocusService.ACTION_PAUSE);
        i.putExtra("remainingMs", call.getLong("remainingMs", 0L));
        i.putExtra("totalMs", call.getLong("totalMs", 25 * 60 * 1000L));
        i.putExtra("isBreak", Boolean.TRUE.equals(call.getBoolean("isBreak", false)));
        i.putExtra("islandEnabled", Boolean.TRUE.equals(call.getBoolean("islandEnabled", false)));
        i.putExtra("title", call.getString("title", "โหมดโฟกัส"));
        i.putExtra("accentColor", call.getString("accentColor", "#22d3ee"));
        try {
            ContextCompat.startForegroundService(ctx, i);
            call.resolve(new JSObject().put("paused", true));
        } catch (Exception e) {
            call.resolve(new JSObject().put("paused", false));
        }
    }

    @PluginMethod
    public void stopFocusTimer(PluginCall call) {
        Context ctx = getContext();
        Intent i = new Intent(ctx, ChronoFocusService.class);
        i.setAction(ChronoFocusService.ACTION_STOP);
        i.putExtra("fromUser", false);
        try {
            ctx.startService(i);
        } catch (Exception ignored) {
        }
        call.resolve(new JSObject().put("stopped", true));
    }

    @PluginMethod
    public void setIslandEnabled(PluginCall call) {
        Context ctx = getContext();
        boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", false));
        Intent i = new Intent(ctx, ChronoFocusService.class);
        i.setAction(ChronoFocusService.ACTION_SET_ISLAND);
        i.putExtra("enabled", enabled);
        try {
            ctx.startService(i);
        } catch (Exception ignored) {
        }
        call.resolve(new JSObject().put("enabled", enabled));
    }

    @PluginMethod
    public void checkOverlayPermission(PluginCall call) {
        boolean granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(getContext());
        call.resolve(new JSObject().put("granted", granted));
    }

    @PluginMethod
    public void requestOverlayPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(getContext())) {
            try {
                Intent intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + getContext().getPackageName())
                );
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(intent);
            } catch (Exception ignored) {
            }
        }
        call.resolve(new JSObject().put("requested", true));
    }
}
