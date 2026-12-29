package app.chrono.study;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.widget.RemoteViews;
import androidx.core.view.accessibility.AccessibilityEventCompat;
import java.util.List;

/* JADX INFO: loaded from: classes.dex */
public class ChronoTasksWidgetProvider extends AppWidgetProvider {
    public static final String ACTION_COMPLETE_TASK = "app.chrono.study.widget.COMPLETE_TASK";
    public static final String ACTION_TASKS_REFRESH = "app.chrono.study.widget.TASKS_REFRESH";
    public static final String EXTRA_TASK_ID = "chrono_task_id";

    public static int updateAllWidgets(Context context) {
        AppWidgetManager appWidgetManager = AppWidgetManager.getInstance(context);
        int[] appWidgetIds = appWidgetManager.getAppWidgetIds(new ComponentName(context, (Class<?>) ChronoTasksWidgetProvider.class));
        if (appWidgetIds == null || appWidgetIds.length <= 0) {
            return 0;
        }
        for (int i : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, i);
        }
        return appWidgetIds.length;
    }

    public static void updateSingleWidget(Context context, AppWidgetManager appWidgetManager, int i) {
        RemoteViews remoteViews = new RemoteViews(context.getPackageName(), R.layout.widget_tasks);
        ChronoWidgetDataHelper.WidgetTheme theme = ChronoWidgetDataHelper.getWidgetTheme(context);
        ChronoWidgetDataHelper.applyWidgetSurface(context, remoteViews, R.id.tasks_widget_root, theme);
        remoteViews.setTextColor(R.id.tasks_widget_title, theme.ink);
        remoteViews.setInt(R.id.tasks_widget_count, "setBackgroundResource", theme.headerBtnBgRes());
        remoteViews.setTextColor(R.id.tasks_widget_count, theme.accent);
        remoteViews.setInt(R.id.tasks_widget_add, "setBackgroundResource", theme.headerBtnBgRes());
        remoteViews.setTextColor(R.id.tasks_widget_add, theme.accent);
        remoteViews.setInt(R.id.tasks_widget_refresh, "setBackgroundResource", theme.headerBtnBgRes());
        remoteViews.setTextColor(R.id.tasks_widget_refresh, theme.muted);
        List<ChronoWidgetDataHelper.TaskItem> pendingTasksForWidget = ChronoWidgetDataHelper.getPendingTasksForWidget(context);
        remoteViews.setTextViewText(R.id.tasks_widget_count, pendingTasksForWidget.size() + " ค้าง");
        Intent intent = new Intent(context, (Class<?>) ChronoTasksWidgetService.class);
        intent.putExtra("appWidgetId", i);
        intent.setData(Uri.parse("chrono://tasks-widget/" + i + "/" + System.currentTimeMillis()));
        remoteViews.setRemoteAdapter(R.id.tasks_widget_list, intent);
        remoteViews.setEmptyView(R.id.tasks_widget_list, R.id.tasks_widget_empty);
        int i2 = (Build.VERSION.SDK_INT >= 23 ? AccessibilityEventCompat.TYPE_VIEW_TARGETED_BY_SCROLL : 0) | 134217728;
        Intent intent2 = new Intent(context, (Class<?>) MainActivity.class);
        intent2.setFlags(335544320);
        intent2.putExtra("open_tab", "tasks");
        int i3 = i * 100;
        PendingIntent activity = PendingIntent.getActivity(context, i3 + 61, intent2, i2);
        remoteViews.setOnClickPendingIntent(R.id.tasks_widget_header, activity);
        remoteViews.setOnClickPendingIntent(R.id.tasks_widget_empty, activity);
        Intent intent3 = new Intent(context, (Class<?>) MainActivity.class);
        intent3.setFlags(335544320);
        intent3.putExtra("open_tab", "tasks_add");
        remoteViews.setOnClickPendingIntent(R.id.tasks_widget_add, PendingIntent.getActivity(context, i3 + 62, intent3, i2));
        Intent intent4 = new Intent(context, (Class<?>) ChronoTasksWidgetProvider.class);
        intent4.setAction(ACTION_TASKS_REFRESH);
        remoteViews.setOnClickPendingIntent(R.id.tasks_widget_refresh, PendingIntent.getBroadcast(context, i3 + 63, intent4, i2));
        Intent intent5 = new Intent(context, (Class<?>) ChronoTasksWidgetProvider.class);
        intent5.setAction(ACTION_COMPLETE_TASK);
        remoteViews.setPendingIntentTemplate(R.id.tasks_widget_list, PendingIntent.getBroadcast(context, i3 + 64, intent5, 134217728 | (Build.VERSION.SDK_INT >= 31 ? 33554432 : 0)));
        appWidgetManager.updateAppWidget(i, remoteViews);
        appWidgetManager.notifyAppWidgetViewDataChanged(i, R.id.tasks_widget_list);
    }

    @Override // android.appwidget.AppWidgetProvider, android.content.BroadcastReceiver
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || intent.getAction() == null) {
            return;
        }
        String action = intent.getAction();
        if (!ACTION_COMPLETE_TASK.equals(action)) {
            if (ACTION_TASKS_REFRESH.equals(action) || "android.intent.action.DATE_CHANGED".equals(action) || "android.intent.action.BOOT_COMPLETED".equals(action)) {
                updateAllWidgets(context);
                return;
            }
            return;
        }
        String stringExtra = intent.getStringExtra(EXTRA_TASK_ID);
        if (stringExtra == null || stringExtra.isEmpty()) {
            return;
        }
        ChronoWidgetDataHelper.markTaskCompletedFromWidget(context, stringExtra);
        ChronoScheduleWidgetProvider.updateAllChronoWidgets(context);
    }

    @Override // android.appwidget.AppWidgetProvider
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] iArr) {
        for (int i : iArr) {
            updateSingleWidget(context, appWidgetManager, i);
        }
    }
}
