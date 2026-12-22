package com.promovote.testlab

import android.provider.Settings
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// True on the phones of Google's Firebase Test Lab (Play's pre-launch check runs there). Google sets this system setting;
// it reads nothing about a person.
class TestLabModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TestLab")

    Constant("isTestLab") {
      try {
        Settings.System.getString(appContext.reactContext?.contentResolver, "firebase.test.lab") == "true"
      } catch (e: Exception) {
        false
      }
    }
  }
}
