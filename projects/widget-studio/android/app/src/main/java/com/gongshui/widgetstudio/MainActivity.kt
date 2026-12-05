package com.gongshui.widgetstudio

import android.app.Activity
import android.graphics.Color
import android.os.Bundle

/**
 * Intentionally empty host activity.
 *
 * The app exists primarily to register and host Android home-screen widgets.
 * Keep this surface visually quiet; widget experiences live on the launcher.
 */
class MainActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.WHITE
        window.navigationBarColor = Color.WHITE
        window.decorView.systemUiVisibility =
            android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR or
                android.view.View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
        window.decorView.setBackgroundColor(Color.WHITE)
    }
}
