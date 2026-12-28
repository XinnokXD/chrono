package app.chrono.study;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/* JADX INFO: loaded from: classes.dex */
public class ChronoWidgetService extends RemoteViewsService {

    private static class ChronoWidgetFactory implements RemoteViewsService.RemoteViewsFactory {
        private final int appWidgetId;
        private final Context context;
        private List<ChronoWidgetDataHelper.ClassItem> items = new ArrayList();
        private boolean isViewingToday = true;
        private int nowMinutes = 0;
        private String nextClassId = null;

        ChronoWidgetFactory(Context context, Intent intent) {
            this.context = context;
            this.appWidgetId = intent.getIntExtra("appWidgetId", 0);
        }

        private void reloadData() {
            int widgetDayOffset = ChronoWidgetDataHelper.getWidgetDayOffset(this.context, this.appWidgetId);
            this.isViewingToday = widgetDayOffset == 0;
            Calendar calendar = Calendar.getInstance();
            this.nowMinutes = (calendar.get(11) * 60) + calendar.get(12);
            calendar.add(6, widgetDayOffset);
            List<ChronoWidgetDataHelper.ClassItem> classesForJsDay = ChronoWidgetDataHelper.getClassesForJsDay(this.context, ChronoWidgetDataHelper.calendarToJsDay(calendar));
            this.items = classesForJsDay;
            this.nextClassId = null;
            if (this.isViewingToday) {
                for (ChronoWidgetDataHelper.ClassItem classItem : classesForJsDay) {
                    if (this.nowMinutes < classItem.startMinutes) {
                        this.nextClassId = classItem.id;
                        return;
                    }
                }
            }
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
            ChronoWidgetDataHelper.ClassItem classItem = this.items.get(i);
            RemoteViews remoteViews = new RemoteViews(this.context.getPackageName(), R.layout.widget_class_item);
            boolean z = this.isViewingToday && classItem.endMinutes > classItem.startMinutes && this.nowMinutes >= classItem.startMinutes && this.nowMinutes < classItem.endMinutes;
            boolean z2 = this.isViewingToday && this.nowMinutes >= classItem.endMinutes;
            boolean z3 = this.isViewingToday && !z && classItem.id.equals(this.nextClassId);
            int colorSafe = ChronoWidgetDataHelper.parseColorSafe(classItem.color, "#06b6d4");
            remoteViews.setInt(R.id.widget_item_root, "setBackgroundResource", z ? R.drawable.widget_row_live_bg : R.drawable.widget_row_bg);
            remoteViews.setInt(R.id.item_color_bar, "setBackgroundColor", z2 ? Color.parseColor("#52525B") : colorSafe);
            remoteViews.setTextViewText(R.id.item_start_time, classItem.startTime);
            remoteViews.setTextViewText(R.id.item_end_time, classItem.endTime);
            remoteViews.setTextColor(R.id.item_start_time, z2 ? Color.parseColor("#71717A") : Color.parseColor("#FAFAFA"));
            remoteViews.setTextViewText(R.id.item_code, classItem.code);
            int i2 = R.id.item_code;
            if (z2) {
                colorSafe = Color.parseColor("#71717A");
            }
            remoteViews.setTextColor(i2, colorSafe);
            remoteViews.setTextViewText(R.id.item_name, classItem.name);
            remoteViews.setTextColor(R.id.item_name, z2 ? Color.parseColor("#71717A") : Color.parseColor("#F4F4F5"));
            if (classItem.room == null || classItem.room.isEmpty()) {
                remoteViews.setViewVisibility(R.id.item_room, 8);
            } else {
                remoteViews.setViewVisibility(R.id.item_room, 0);
                remoteViews.setTextViewText(R.id.item_room, classItem.room);
                remoteViews.setTextColor(R.id.item_room, z2 ? Color.parseColor("#52525B") : Color.parseColor("#A1A1AA"));
            }
            if (z) {
                remoteViews.setViewVisibility(R.id.item_status_tag, 0);
                remoteViews.setTextViewText(R.id.item_status_tag, "● LIVE");
                remoteViews.setTextColor(R.id.item_status_tag, Color.parseColor("#22D3EE"));
            } else if (z3) {
                remoteViews.setViewVisibility(R.id.item_status_tag, 0);
                remoteViews.setTextViewText(R.id.item_status_tag, "ถัดไป");
                remoteViews.setTextColor(R.id.item_status_tag, Color.parseColor("#FBBF24"));
            } else if (z2) {
                remoteViews.setViewVisibility(R.id.item_status_tag, 0);
                remoteViews.setTextViewText(R.id.item_status_tag, "เสร็จแล้ว");
                remoteViews.setTextColor(R.id.item_status_tag, Color.parseColor("#52525B"));
            } else {
                remoteViews.setViewVisibility(R.id.item_status_tag, 8);
            }
            Intent intent = new Intent();
            intent.putExtra("open_tab", "schedule");
            remoteViews.setOnClickFillInIntent(R.id.widget_item_root, intent);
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
            reloadData();
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public void onDataSetChanged() {
            reloadData();
        }

        @Override // android.widget.RemoteViewsService.RemoteViewsFactory
        public void onDestroy() {
            this.items.clear();
        }
    }

    @Override // android.widget.RemoteViewsService
    public RemoteViewsService.RemoteViewsFactory onGetViewFactory(Intent intent) {
        return new ChronoWidgetFactory(getApplicationContext(), intent);
    }
}
