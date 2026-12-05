package com.gongshui.widgetstudio

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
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

/**
 * Launcher tile for the original Mercury Switch V4 experience.
 * Tapping opens the exact bundled WebGL2 component in an immersive WebView.
 */
class LiquidMercuryWidgetProvider : AppWidgetProvider() {
    override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
        ids.forEach { render(context, manager, it) }
    }

    companion object {
        private fun render(context: Context, manager: AppWidgetManager, id: Int) {
            val views = RemoteViews(context.packageName, R.layout.widget_liquid_mercury)
            views.setImageViewBitmap(R.id.mercury_art, drawWidget(context))
            val launch = Intent(context, MainActivity::class.java).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
                putExtra("open_experience", "mercury-switch-v4")
            }
            val pending = PendingIntent.getActivity(
                context, id, launch,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            views.setOnClickPendingIntent(R.id.mercury_widget_root, pending)
            manager.updateAppWidget(id, views)
        }

        private fun drawWidget(context: Context): Bitmap {
            val density = context.resources.displayMetrics.density
            val w = (320 * density).toInt().coerceAtLeast(1)
            val h = (116 * density).toInt().coerceAtLeast(1)
            val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            canvas.scale(density, density)
            val p = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

            p.shader = LinearGradient(0f, 0f, 320f, 116f,
                intArrayOf(Color.rgb(35, 40, 49), Color.rgb(13, 16, 22), Color.rgb(25, 30, 39)),
                null, Shader.TileMode.CLAMP)
            canvas.drawRoundRect(RectF(0f, 0f, 320f, 116f), 22f, 22f, p)
            p.shader = null

            p.color = Color.rgb(154, 164, 180)
            p.textSize = 9f
            p.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            canvas.drawText("GONGSHUI  /  MERCURY SWITCH V4", 18f, 22f, p)

            val left = 20f
            val right = 300f
            val cy = 66f
            val top = 37f
            val bottom = 96f
            p.shader = LinearGradient(0f, top, 0f, bottom,
                intArrayOf(Color.rgb(174, 184, 199), Color.rgb(47, 55, 69), Color.rgb(8, 11, 17), Color.rgb(124, 136, 153)),
                floatArrayOf(0f, .22f, .72f, 1f), Shader.TileMode.CLAMP)
            canvas.drawRoundRect(RectF(left, top, right, bottom), 30f, 30f, p)
            p.shader = null
            p.color = Color.rgb(8, 11, 17)
            canvas.drawRoundRect(RectF(left + 5f, top + 5f, right - 5f, bottom - 5f), 25f, 25f, p)

            p.shader = LinearGradient(0f, top + 5f, 0f, bottom - 5f,
                intArrayOf(0x332c394b, 0x00101620, 0x443b4658), null, Shader.TileMode.CLAMP)
            canvas.drawRoundRect(RectF(left + 6f, top + 6f, right - 6f, bottom - 6f), 24f, 24f, p)
            p.shader = null

            val cx = 74f
            val rx = 43f
            val ry = 22f
            p.shader = RadialGradient(cx - 14f, cy - 13f, 72f,
                intArrayOf(Color.rgb(255, 255, 255), Color.rgb(190, 199, 211),
                    Color.rgb(73, 84, 101), Color.rgb(235, 240, 247),
                    Color.rgb(37, 45, 58), Color.rgb(151, 163, 180)),
                floatArrayOf(0f, .18f, .39f, .57f, .79f, 1f), Shader.TileMode.CLAMP)
            canvas.drawOval(RectF(cx - rx, cy - ry, cx + rx, cy + ry), p)
            p.shader = null

            p.shader = LinearGradient(cx - 28f, cy - ry, cx + 25f, cy + ry,
                intArrayOf(0x00ffffff, 0x88ffffff.toInt(), 0x16ffffff, 0x55333f50), 
                floatArrayOf(0f, .28f, .62f, 1f), Shader.TileMode.CLAMP)
            canvas.drawOval(RectF(cx - rx + 2f, cy - ry + 2f, cx + rx - 2f, cy + ry - 2f), p)
            p.shader = null
            p.color = 0x88ffffff.toInt()
            p.strokeWidth = 1.1f
            p.style = Paint.Style.STROKE
            canvas.drawArc(RectF(cx - 31f, cy - 17f, cx + 30f, cy + 16f), 202f, 105f, false, p)
            p.style = Paint.Style.FILL

            p.color = Color.rgb(125, 136, 153)
            p.textSize = 10f
            p.typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL)
            canvas.drawText("TAP TO EXPERIENCE", 188f, 25f, p)
            p.color = Color.rgb(112, 122, 139)
            p.textSize = 8f
            p.typeface = Typeface.create("sans-serif", Typeface.NORMAL)
            canvas.drawText("ORIGINAL WEBGL2 LIQUID PHYSICS", 18f, 108f, p)
            return bitmap
        }
    }
}
