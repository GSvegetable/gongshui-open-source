package com.gongshui.widgetstudio

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.LinearGradient
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import android.widget.RemoteViews
import kotlin.math.min

/**
 * Native home-screen adaptation of Gongshui's Liquid Mercury Toggle.
 *
 * AppWidget RemoteViews cannot host the original WebGL/Canvas custom element.
 * This renderer recreates its dark capsule and reflective mercury body as a
 * launcher-safe bitmap. Tapping the widget changes its persistent ON/OFF state.
 */
class LiquidMercuryWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(
        context: Context,
        manager: AppWidgetManager,
        ids: IntArray
    ) {
        ids.forEach { render(context, manager, it) }
    }

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action != ACTION_TOGGLE) return
        val id = intent.getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID)
        val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        if (id != AppWidgetManager.INVALID_APPWIDGET_ID) {
            val key = "checked_$id"
            prefs.edit().putBoolean(key, !prefs.getBoolean(key, false)).apply()
            render(context, AppWidgetManager.getInstance(context), id)
        } else {
            val manager = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, LiquidMercuryWidgetProvider::class.java)
            manager.getAppWidgetIds(component).forEach { widgetId ->
                val key = "checked_$widgetId"
                prefs.edit().putBoolean(key, !prefs.getBoolean(key, false)).apply()
                render(context, manager, widgetId)
            }
        }
    }

    companion object {
        private const val ACTION_TOGGLE = "com.gongshui.widgetstudio.LIQUID_TOGGLE"
        private const val PREFS = "liquid_mercury_widget"

        private fun render(context: Context, manager: AppWidgetManager, id: Int) {
            val checked = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getBoolean("checked_$id", false)
            val views = RemoteViews(context.packageName, R.layout.widget_liquid_mercury)
            views.setImageViewBitmap(R.id.mercury_art, drawWidget(context, checked))
            views.setTextViewText(R.id.mercury_state, if (checked) "ON" else "OFF")
            val toggle = Intent(context, LiquidMercuryWidgetProvider::class.java).apply {
                action = ACTION_TOGGLE
                putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id)
            }
            val pending = PendingIntent.getBroadcast(
                context, id, toggle,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.mercury_widget_root, pending)
            manager.updateAppWidget(id, views)
        }

        private fun drawWidget(context: Context, checked: Boolean): Bitmap {
            val density = context.resources.displayMetrics.density
            val w = (320 * density).toInt().coerceAtLeast(1)
            val h = (116 * density).toInt().coerceAtLeast(1)
            val scale = density
            val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            canvas.scale(scale, scale)
            val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

            // A quiet charcoal studio background.
            p.shader = LinearGradient(0f, 0f, 320f, 116f,
                intArrayOf(Color.rgb(35, 40, 49), Color.rgb(13, 16, 22), Color.rgb(25, 30, 39)),
                null, Shader.TileMode.CLAMP)
            canvas.drawRoundRect(RectF(0f, 0f, 320f, 116f), 22f, 22f, p)
            p.shader = null

            p.color = Color.rgb(154, 164, 180)
            p.textSize = 9f
            p.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            p.letterSpacing = 0.18f
            canvas.drawText("GONGSHUI  /  MERCURY SWITCH", 18f, 22f, p)

            val left = 20f
            val right = 300f
            val cy = 66f
            val top = 37f
            val bottom = 96f

            // Deep capsule cavity with a machined silver rim.
            p.shader = LinearGradient(0f, top, 0f, bottom,
                intArrayOf(Color.rgb(174, 184, 199), Color.rgb(47, 55, 69), Color.rgb(8, 11, 17), Color.rgb(124, 136, 153)),
                floatArrayOf(0f, .22f, .72f, 1f), Shader.TileMode.CLAMP)
            canvas.drawRoundRect(RectF(left, top, right, bottom), 30f, 30f, p)
            p.shader = null
            p.color = Color.rgb(8, 11, 17)
            canvas.drawRoundRect(RectF(left + 5f, top + 5f, right - 5f, bottom - 5f), 25f, 25f, p)

            // Soft inner reflections, kept restrained so the metal stays dimensional.
            p.shader = LinearGradient(0f, top + 5f, 0f, bottom - 5f,
                intArrayOf(0x332c394b, 0x00101620, 0x443b4658), null, Shader.TileMode.CLAMP)
            canvas.drawRoundRect(RectF(left + 6f, top + 6f, right - 6f, bottom - 6f), 24f, 24f, p)
            p.shader = null

            val cx = if (checked) 246f else 74f
            val rx = 43f
            val ry = 22f

            // Mercury slug: layered radial specular response, like a polished liquid-metal bead.
            p.shader = RadialGradient(cx - 14f, cy - 13f, 72f,
                intArrayOf(Color.rgb(255, 255, 255), Color.rgb(190, 199, 211),
                    Color.rgb(73, 84, 101), Color.rgb(235, 240, 247),
                    Color.rgb(37, 45, 58), Color.rgb(151, 163, 180)),
                floatArrayOf(0f, .18f, .39f, .57f, .79f, 1f), Shader.TileMode.CLAMP)
            canvas.drawOval(RectF(cx - rx, cy - ry, cx + rx, cy + ry), p)
            p.shader = null

            // Thin softbox highlight and a darker meniscus edge.
            p.shader = LinearGradient(cx - 28f, cy - ry, cx + 25f, cy + ry,
                intArrayOf(0x00ffffff, 0x88ffffff, 0x16ffffff, 0x55333f50),
                floatArrayOf(0f, .28f, .62f, 1f), Shader.TileMode.CLAMP)
            canvas.drawOval(RectF(cx - rx + 2f, cy - ry + 2f, cx + rx - 2f, cy + ry - 2f), p)
            p.shader = null
            p.color = 0x88ffffff.toInt()
            p.strokeWidth = 1.1f
            p.style = Paint.Style.STROKE
            canvas.drawArc(RectF(cx - 31f, cy - 17f, cx + 30f, cy + 16f), 202f, 105f, false, p)
            p.style = Paint.Style.FILL

            // State indicator.
            p.color = if (checked) Color.rgb(224, 232, 243) else Color.rgb(125, 136, 153)
            p.textSize = 10f
            p.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            p.letterSpacing = .16f
            canvas.drawText(if (checked) "ON" else "OFF", 270f, 25f, p)
            p.color = Color.rgb(112, 122, 139)
            p.textSize = 8f
            p.typeface = Typeface.create("sans-serif", Typeface.NORMAL)
            p.letterSpacing = .08f
            canvas.drawText("TAP TO TOGGLE", 18f, 108f, p)
            return bitmap
        }
    }
}
