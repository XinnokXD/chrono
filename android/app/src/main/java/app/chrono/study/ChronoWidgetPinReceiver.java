package app.chrono.study;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class ChronoWidgetPinReceiver extends BroadcastReceiver {
    public static final String ACTION_PIN_CONFIRMED = "app.chrono.study.widget.PIN_CONFIRMED";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String widgetType = intent.getStringExtra("widgetType");
        if (widgetType == null || widgetType.isEmpty()) {
            widgetType = "schedule";
        }
        ChronoWidgetDataHelper.recordLastPinnedWidget(context, widgetType);
        ChronoScheduleWidgetProvider.updateAllChronoWidgets(context);
        MainActivity.dispatchWidgetPinned(widgetType);
    }
}
