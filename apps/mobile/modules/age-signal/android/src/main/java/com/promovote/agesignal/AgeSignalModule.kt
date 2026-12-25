package com.promovote.agesignal

import com.google.android.play.agesignals.AgeSignalsManagerFactory
import com.google.android.play.agesignals.ApplicableAgeFeaturesRequest
import com.google.android.play.agesignals.model.ApplicableAgeFeature
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// The one question expo-age-range 58 cannot ask on Android: does Google Play share the age signal for this person at
// all? Google Play answers, the app never looks at a location. Shows nothing on the screen.
class AgeSignalModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AgeSignal")

    AsyncFunction("appliesAsync") { promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      AgeSignalsManagerFactory.create(context.applicationContext)
        .getApplicableAgeFeatures(ApplicableAgeFeaturesRequest.builder().build())
        .addOnSuccessListener { promise.resolve(it.features().contains(ApplicableAgeFeature.MANDATORY_SHARING)) }
        .addOnFailureListener { promise.reject(CodedException("ERR_AGE_SIGNAL", it.message, it)) }
        .addOnCanceledListener { promise.reject(CodedException("ERR_AGE_SIGNAL", "cancelled", null)) }
    }
  }
}
