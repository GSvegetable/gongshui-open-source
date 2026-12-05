package com.gongshui.widgetstudio

import android.app.Activity
import android.graphics.Color
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Bundle
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import java.util.Locale

class MainActivity : Activity(), SensorEventListener {
    private var webView: WebView? = null
    private lateinit var sensorManager: SensorManager
    private var accelerometer: Sensor? = null
    private var sensorsActive = false
    private var filteredX = 0f
    private var filteredY = 0f

    inner class MercuryBridge {
        @JavascriptInterface
        fun startSensors() {
            runOnUiThread {
                val sensor = accelerometer
                if (sensor != null && !sensorsActive) {
                    sensorsActive = sensorManager.registerListener(
                        this@MainActivity, sensor, SensorManager.SENSOR_DELAY_GAME
                    )
                }
            }
        }

        @JavascriptInterface
        fun stopSensors() {
            runOnUiThread { stopMotionSensors() }
        }
    }

    @Suppress("DEPRECATION")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.rgb(11, 14, 19)
        window.navigationBarColor = Color.rgb(11, 14, 19)
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_FULLSCREEN or
            View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
            View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
            View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
            View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION

        sensorManager = getSystemService(SENSOR_SERVICE) as SensorManager
        accelerometer = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)

        val web = WebView(this)
        webView = web
        web.setBackgroundColor(Color.rgb(11, 14, 19))
        web.setLayerType(View.LAYER_TYPE_HARDWARE, null)
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = false
        web.settings.allowFileAccess = true
        web.settings.allowContentAccess = false
        web.settings.mediaPlaybackRequiresUserGesture = true
        web.addJavascriptInterface(MercuryBridge(), "MercuryBridge")
        web.webViewClient = WebViewClient()
        web.webChromeClient = WebChromeClient()
        setContentView(web)
        web.loadUrl("file:///android_asset/mercury-game/index.html")
    }

    override fun onSensorChanged(event: SensorEvent) {
        if (!sensorsActive || event.sensor.type != Sensor.TYPE_ACCELEROMETER) return
        val x = (-event.values[0] / SensorManager.GRAVITY_EARTH).coerceIn(-1f, 1f)
        val y = (event.values[1] / SensorManager.GRAVITY_EARTH).coerceIn(-1f, 1f)
        filteredX += (x - filteredX) * 0.18f
        filteredY += (y - filteredY) * 0.18f
        val js = String.format(Locale.US, "window.setDeviceGravity(%.4f,%.4f)", filteredX, filteredY)
        runOnUiThread { webView?.evaluateJavascript(js, null) }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    private fun stopMotionSensors() {
        if (sensorsActive) sensorManager.unregisterListener(this)
        sensorsActive = false
        filteredX = 0f
        filteredY = 0f
    }

    override fun onPause() {
        stopMotionSensors()
        super.onPause()
    }

    override fun onDestroy() {
        stopMotionSensors()
        webView?.apply {
            removeJavascriptInterface("MercuryBridge")
            stopLoading()
            loadUrl("about:blank")
            destroy()
        }
        webView = null
        super.onDestroy()
    }
}
