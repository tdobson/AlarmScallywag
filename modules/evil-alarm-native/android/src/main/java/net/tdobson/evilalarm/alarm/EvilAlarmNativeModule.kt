package net.tdobson.evilalarm.alarm

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class EvilAlarmNativeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("EvilAlarmNative")

    Events("onChange")

    Function("hello") {
      "Hello world! 👋"
    }

    AsyncFunction("setValueAsync") { value: String ->
      sendEvent("onChange", mapOf(
        "value" to value
      ))
    }
  }
}
