package local.petpaws.mobile

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.RemoteViews
import java.util.Calendar
import org.json.JSONArray

class PetPawsProvider : AppWidgetProvider() {
  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    when (intent.action) {
      REFRESH, Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED, Intent.ACTION_MY_PACKAGE_REPLACED -> refresh(context)
    }
  }

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) =
    refresh(context)

  override fun onAppWidgetOptionsChanged(
    context: Context, manager: AppWidgetManager, id: Int, options: Bundle
  ) = refresh(context)

  override fun onDisabled(context: Context) {
    context.getSystemService(AlarmManager::class.java).cancel(alarmIntent(context))
  }

  private fun refresh(context: Context) {
    val manager = AppWidgetManager.getInstance(context)
    val ids = manager.getAppWidgetIds(ComponentName(context, PetPawsProvider::class.java))
    if (ids.isEmpty()) return

    val now = System.currentTimeMillis()
    val calendar = Calendar.getInstance()
    val plan = context.assets.open("pet-paws-light-plan.json")
      .bufferedReader().use { JSONArray(it.readText()) }
    val accelerated = BuildConfig.DEBUG && PetPawsWidgetBuild.accelerated
    fun light(at: Long): String {
      if (accelerated) return if (Math.floorDiv(at, 900_000L) % 2L == 0L) "day" else "night"
      calendar.timeInMillis = at
      val minute = calendar.get(Calendar.HOUR_OF_DAY) * 60 + calendar.get(Calendar.MINUTE)
      return (plan.length() - 1 downTo 0).firstNotNullOfOrNull { index ->
        val entry = plan.getJSONObject(index)
        entry.getString("light").takeIf { entry.getInt("minute") <= minute }
      } ?: "day"
    }

    val current = light(now)
    val view = RemoteViews(context.packageName, R.layout.pet_paws_widget)
    view.setImageViewResource(R.id.pet_paws_frame, if (current == "night") R.drawable.pet_night else R.drawable.pet_day)
    val openHome = Intent(Intent.ACTION_VIEW, Uri.parse("petpaws://home"), context, MainActivity::class.java)
    view.setOnClickPendingIntent(
      R.id.pet_paws_frame,
      PendingIntent.getActivity(context, 1, openHome, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    )
    manager.updateAppWidget(ids, view)

    calendar.timeInMillis = now
    calendar.add(Calendar.DAY_OF_YEAR, 1)
    val end = calendar.timeInMillis
    var next = (Math.floorDiv(now, 60_000L) + 1) * 60_000L
    while (next < end && light(next) == current) next += 60_000L
    context.getSystemService(AlarmManager::class.java)
      .setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, minOf(next, end), alarmIntent(context))
  }

  private fun alarmIntent(context: Context) = PendingIntent.getBroadcast(
    context, 2, Intent(context, PetPawsProvider::class.java).setAction(REFRESH),
    PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
  )

  companion object {
    private const val REFRESH = "local.petpaws.mobile.REFRESH_WIDGET"
  }
}
