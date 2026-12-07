package com.mayank.ledgerx.appicon

import android.content.ComponentName
import android.content.pm.PackageManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class AppIconModule : Module() {
  companion object {
    private const val DEFAULT_VARIANT = "bahi-mark"

    private val VARIANT_TO_ALIAS = linkedMapOf(
      "bahi-mark" to "MainActivityBahiMark",
      "tally-cross" to "MainActivityTallyCross",
      "rupee-seal" to "MainActivityRupeeSeal",
      "flow-balance" to "MainActivityFlowBalance",
      "khatabook-grid" to "MainActivityKhatabookGrid"
    )
  }

  override fun definition() = ModuleDefinition {
    Name("AppIcon")

    Function("getIconName") {
      getCurrentVariant()
    }

    AsyncFunction("setIconName") { variantId: String ->
      val context = appContext.reactContext ?: return@AsyncFunction false
      val targetAlias = VARIANT_TO_ALIAS[variantId] ?: return@AsyncFunction false

      if (getCurrentVariant() == variantId) {
        return@AsyncFunction false
      }

      val pm = context.packageManager
      val pkg = context.packageName
      val targetComponent = ComponentName(pkg, "$pkg.$targetAlias")

      // Enable the new launcher alias first so there is never a window with zero
      // enabled launcher activities, then disable all other aliases.
      pm.setComponentEnabledSetting(
        targetComponent,
        PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
        PackageManager.DONT_KILL_APP
      )

      for ((id, alias) in VARIANT_TO_ALIAS) {
        if (id == variantId) continue
        val otherComponent = ComponentName(pkg, "$pkg.$alias")
        val state = pm.getComponentEnabledSetting(otherComponent)
        if (state != PackageManager.COMPONENT_ENABLED_STATE_DISABLED) {
          pm.setComponentEnabledSetting(
            otherComponent,
            PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP
          )
        }
      }

      true
    }
  }

  private fun getCurrentVariant(): String {
    val context = appContext.reactContext ?: return DEFAULT_VARIANT
    val pm = context.packageManager
    val pkg = context.packageName

    for ((id, alias) in VARIANT_TO_ALIAS) {
      val component = ComponentName(pkg, "$pkg.$alias")
      val state = pm.getComponentEnabledSetting(component)
      if (state == PackageManager.COMPONENT_ENABLED_STATE_ENABLED) {
        return id
      }
    }

    // Before any dynamic switch, all aliases have COMPONENT_ENABLED_STATE_DEFAULT,
    // and only the manifest-enabled default alias (bahi-mark) is active.
    return DEFAULT_VARIANT
  }
}
