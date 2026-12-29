package app.chrono.study;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.appcompat.app.AppCompatActivity;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Iterator;
import java.util.List;

/* JADX INFO: loaded from: classes.dex */
@CapacitorPlugin(name = "ChronoWidget")
public class ChronoWidgetPlugin extends Plugin {
    static /* synthetic */ void lambda$setKeepScreenOn$0(boolean z, Activity activity) {
        if (z) {
            activity.getWindow().addFlags(128);
        } else {
            activity.getWindow().clearFlags(128);
        }
    }

    @PluginMethod
    public void consumePendingActions(PluginCall pluginCall) {
        List<String> listConsumePendingCompletedTaskIds = ChronoWidgetDataHelper.consumePendingCompletedTaskIds(getContext());
        JSArray jSArray = new JSArray();
        Iterator<String> it = listConsumePendingCompletedTaskIds.iterator();
        while (it.hasNext()) {
            jSArray.put(it.next());
        }
        JSObject jSObject = new JSObject();
        jSObject.put("completedTaskIds", (Object) jSArray);
        pluginCall.resolve(jSObject);
    }

    @PluginMethod
    public void getWidgetStatus(PluginCall pluginCall) {
        int scheduleCount = 0;
        int miniCount = 0;
        int tasksCount = 0;
        int examCount = 0;
        boolean pinSupported = false;
        Context context = getContext();
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        if (appWidgetManager != null) {
            int[] ids1 = appWidgetManager.getAppWidgetIds(new ComponentName(context, (Class<?>) ChronoScheduleWidgetProvider.class));
            int[] ids2 = appWidgetManager.getAppWidgetIds(new ComponentName(context, (Class<?>) ChronoMiniWidgetProvider.class));
            int[] ids3 = appWidgetManager.getAppWidgetIds(new ComponentName(context, (Class<?>) ChronoTasksWidgetProvider.class));
            int[] ids4 = appWidgetManager.getAppWidgetIds(new ComponentName(context, (Class<?>) ChronoExamWidgetProvider.class));
            scheduleCount = ids1 != null ? ids1.length : 0;
            miniCount = ids2 != null ? ids2.length : 0;
            tasksCount = ids3 != null ? ids3.length : 0;
            examCount = ids4 != null ? ids4.length : 0;
            if (Build.VERSION.SDK_INT >= 26) {
                pinSupported = appWidgetManager.isRequestPinAppWidgetSupported();
            }
        }
        JSObject jSObject = new JSObject();
        jSObject.put("scheduleCount", scheduleCount);
        jSObject.put("miniCount", miniCount);
        jSObject.put("tasksCount", tasksCount);
        jSObject.put("examCount", examCount);
        jSObject.put("installedCount", scheduleCount + miniCount + tasksCount + examCount);
        jSObject.put("pinSupported", pinSupported);
        pluginCall.resolve(jSObject);
    }

    @PluginMethod
    public void loadFullBackupMirror(PluginCall pluginCall) {
        String string;
        Context context = getContext();
        long j = 0;
        if (context != null) {
            SharedPreferences sharedPreferences = context.getSharedPreferences("chrono_backup_prefs", 0);
            string = sharedPreferences.getString("full_state_json", "");
            j = sharedPreferences.getLong("saved_at", 0L);
        } else {
            string = "";
        }
        JSObject jSObject = new JSObject();
        jSObject.put("payload", string != null ? string : "");
        jSObject.put("savedAt", j);
        pluginCall.resolve(jSObject);
    }

    @PluginMethod
    public void pinWidget(PluginCall pluginCall) {
        Context context = getContext();
        String string = pluginCall.getString("widgetType", "schedule");
        JSObject jSObject = new JSObject();
        Class cls = ChronoScheduleWidgetProvider.class;
        if ("mini".equals(string)) {
            cls = ChronoMiniWidgetProvider.class;
        } else if ("tasks".equals(string)) {
            cls = ChronoTasksWidgetProvider.class;
        } else if ("exam".equals(string)) {
            cls = ChronoExamWidgetProvider.class;
        }
        if (Build.VERSION.SDK_INT >= 26) {
            AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
            ComponentName componentName = new ComponentName(context, (Class<?>) cls);
            if (appWidgetManager != null && appWidgetManager.isRequestPinAppWidgetSupported()) {
                boolean zRequestPinAppWidget = appWidgetManager.requestPinAppWidget(componentName, null, null);
                jSObject.put("supported", true);
                jSObject.put("requested", zRequestPinAppWidget);
                jSObject.put("widgetType", string);
                pluginCall.resolve(jSObject);
                return;
            }
        }
        jSObject.put("supported", false);
        jSObject.put("requested", false);
        jSObject.put("widgetType", string);
        pluginCall.resolve(jSObject);
    }

    @PluginMethod
    public void saveFullBackupMirror(PluginCall pluginCall) {
        String string = pluginCall.getString("payload", "");
        Context context = getContext();
        if (context != null && string != null && !string.isEmpty()) {
            context.getSharedPreferences("chrono_backup_prefs", 0).edit().putString("full_state_json", string).putLong("saved_at", System.currentTimeMillis()).apply();
        }
        JSObject jSObject = new JSObject();
        jSObject.put("ok", true);
        pluginCall.resolve(jSObject);
    }

    @PluginMethod
    public void setKeepScreenOn(PluginCall pluginCall) {
        final boolean zEquals = Boolean.TRUE.equals(pluginCall.getBoolean("enabled", false));
        final AppCompatActivity activity = getActivity();
        if (activity != null) {
            activity.runOnUiThread(new Runnable() { // from class: app.chrono.study.ChronoWidgetPlugin$$ExternalSyntheticLambda2
                @Override // java.lang.Runnable
                public final void run() {
                    ChronoWidgetPlugin.lambda$setKeepScreenOn$0(zEquals, activity);
                }
            });
        }
        JSObject jSObject = new JSObject();
        jSObject.put("ok", true);
        jSObject.put("enabled", zEquals);
        pluginCall.resolve(jSObject);
    }

    @PluginMethod
    public void syncWidgetData(PluginCall pluginCall) {
        String string = pluginCall.getString("payload", "");
        Context context = getContext();
        ChronoWidgetDataHelper.saveStateJson(context, string);
        int scheduleCount = ChronoScheduleWidgetProvider.updateAllWidgets(context);
        int miniCount = ChronoMiniWidgetProvider.updateAllWidgets(context);
        int tasksCount = ChronoTasksWidgetProvider.updateAllWidgets(context);
        int examCount = ChronoExamWidgetProvider.updateAllWidgets(context);
        JSObject jSObject = new JSObject();
        jSObject.put("ok", true);
        jSObject.put("scheduleCount", scheduleCount);
        jSObject.put("miniCount", miniCount);
        jSObject.put("tasksCount", tasksCount);
        jSObject.put("examCount", examCount);
        jSObject.put("installedCount", scheduleCount + miniCount + tasksCount + examCount);
        pluginCall.resolve(jSObject);
    }
}
