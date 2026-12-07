import ExpoModulesCore
import UIKit

public class AppIconModule: Module {
  private let defaultVariant = "bahi-mark"

  public func definition() -> ModuleDefinition {
    Name("AppIcon")

    Function("getIconName") { () -> String in
      if Thread.isMainThread {
        return UIApplication.shared.alternateIconName ?? self.defaultVariant
      }
      var current = self.defaultVariant
      DispatchQueue.main.sync {
        current = UIApplication.shared.alternateIconName ?? self.defaultVariant
      }
      return current
    }

    AsyncFunction("setIconName") { (variantId: String, promise: Promise) in
      DispatchQueue.main.async {
        guard UIApplication.shared.supportsAlternateIcons else {
          promise.resolve(false)
          return
        }

        let targetName: String? = (variantId == self.defaultVariant) ? nil : variantId
        if UIApplication.shared.alternateIconName == targetName {
          promise.resolve(false)
          return
        }

        UIApplication.shared.setAlternateIconName(targetName) { error in
          if let error = error {
            promise.reject("ERR_APP_ICON", error.localizedDescription)
          } else {
            promise.resolve(true)
          }
        }
      }
    }
  }
}
