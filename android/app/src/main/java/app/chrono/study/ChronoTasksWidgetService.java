package app.chrono.study;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;

/* JADX INFO: loaded from: classes.dex */
public class ChronoTasksWidgetService extends RemoteViewsService {

    static class TasksWidgetFactory implements RemoteViewsService.RemoteViewsFactory {
        private final Context context;
        private List<ChronoWidgetDataHelper.TaskItem> items = new ArrayList();

        TasksWidgetFactory(Context context) {
            this.context = context;
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public int getCount() {
            return this.items.size();
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public long getItemId(int i) {
            return i;
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public RemoteViews getLoadingView() {
            return null;
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public RemoteViews getViewAt(int i) {
            if (i < 0 || i >= this.items.size()) {
                return null;
            }
            ChronoWidgetDataHelper.TaskItem taskItem = this.items.get(i);
            ChronoWidgetDataHelper.WidgetTheme theme = ChronoWidgetDataHelper.getWidgetTheme(this.context);
            RemoteViews remoteViews = new RemoteViews(this.context.getPackageName(), R.layout.widget_task_item);
            remoteViews.setInt(R.id.task_item_row, "setBackgroundResource", theme.rowBgRes());
            remoteViews.setInt(R.id.task_item_checkbox, "setBackgroundResource", theme.checkboxBgRes());
            remoteViews.setTextViewText(R.id.task_item_title, taskItem.title);
            remoteViews.setTextColor(R.id.task_item_title, theme.ink);
            remoteViews.setTextViewText(R.id.task_item_due, taskItem.dueShort);
            int overdueColor = theme.dark ? Color.parseColor("#FB7185") : Color.parseColor("#BE123C");
            int actColor = theme.dark ? Color.parseColor("#FBBF24") : Color.parseColor("#B45309");
            remoteViews.setTextColor(R.id.task_item_due, taskItem.overdue ? overdueColor : theme.muted);
            if (taskItem.courseCode == null || taskItem.courseCode.isEmpty()) {
                remoteViews.setViewVisibility(R.id.task_item_course, 8);
            } else {
                remoteViews.setViewVisibility(R.id.task_item_course, 0);
                remoteViews.setTextViewText(R.id.task_item_course, taskItem.courseCode);
                remoteViews.setTextColor(R.id.task_item_course, "activity".equals(taskItem.category) ? actColor : theme.accent);
            }
            remoteViews.setViewVisibility(R.id.task_item_urgent_dot, taskItem.urgent ? 0 : 8);
            remoteViews.setTextColor(R.id.task_item_urgent_dot, overdueColor);
            Intent intent = new Intent();
            intent.putExtra(ChronoTasksWidgetProvider.EXTRA_TASK_ID, taskItem.id);
            remoteViews.setOnClickFillInIntent(R.id.task_item_checkbox, intent);
            remoteViews.setOnClickFillInIntent(R.id.task_item_row, intent);
            return remoteViews;
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public int getViewTypeCount() {
            return 1;
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public boolean hasStableIds() {
            return false;
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public void onCreate() {
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public void onDataSetChanged() {
            this.items = ChronoWidgetDataHelper.getPendingTasksForWidget(this.context);
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public void onDestroy() {
            this.items.clear();
        }
    }

    @Override // android.widget.RemoteViewsService
    public RemoteViewsService.RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new TasksWidgetFactory(getApplicationContext());
    }
}
