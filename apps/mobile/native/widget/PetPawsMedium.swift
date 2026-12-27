import SwiftUI
import UIKit
import WidgetKit

private struct SceneEntry: TimelineEntry {
  let date: Date
  let light: String
}

private struct PetTimelineProvider: TimelineProvider {
  private var schedule: DailyTimeline {
    let group = Bundle.main.object(forInfoDictionaryKey: "ExpoWidgetsAppGroupIdentifier") as? String
    let sharedPlan = group.flatMap {
      FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0)
    }.flatMap { try? Data(contentsOf: $0.appendingPathComponent("pet-paws-light-plan.json")) }
    let decoder = JSONDecoder()
    let saved = sharedPlan.flatMap { try? decoder.decode([LightEntry].self, from: $0) }
    let bundled = (try? decoder.decode([LightEntry].self, from: Data(embeddedPlan.utf8))) ?? []
    let plan = saved.flatMap { entries -> [LightEntry]? in
      guard entries.first?.minute == 0,
            entries.allSatisfy({ (0..<1440).contains($0.minute) && ["day", "night"].contains($0.light) }),
            zip(entries, entries.dropFirst()).allSatisfy({ $0.0.minute < $0.1.minute })
      else { return nil }
      return entries
    } ?? bundled
    #if DEBUG
    return DailyTimeline(plan: plan, accelerated: acceleratedBuild)
    #else
    return DailyTimeline(plan: plan)
    #endif
  }

  func placeholder(in context: Context) -> SceneEntry { SceneEntry(date: Date(), light: "day") }

  func getSnapshot(in context: Context, completion: @escaping (SceneEntry) -> Void) {
    let now = Date()
    completion(SceneEntry(date: now, light: schedule.light(at: now, calendar: .autoupdatingCurrent)))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<SceneEntry>) -> Void) {
    let now = Date()
    let calendar = Calendar.autoupdatingCurrent
    let entries = schedule.entries(now: now, calendar: calendar).map {
      SceneEntry(date: $0.date, light: $0.light)
    }
    let refresh = calendar.date(byAdding: .day, value: 1, to: now) ?? now.addingTimeInterval(60)
    completion(Timeline(entries: entries, policy: .after(refresh)))
  }
}

struct PetPawsMedium: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "PetPawsMedium", provider: PetTimelineProvider()) { entry in
      frame(for: entry)
        .widgetURL(URL(string: "petpaws://home"))
    }
    .configurationDisplayName("Pet Paws")
    .description("A little cat by the window.")
    .supportedFamilies([.systemMedium])
    .contentMarginsDisabled()
  }

  @ViewBuilder
  private func frame(for entry: SceneEntry) -> some View {
    let image = GeometryReader { geometry in
      let data = Data(base64Encoded: entry.light == "night" ? nightFrame : dayFrame)
      if let data, let image = UIImage(data: data) {
        Image(uiImage: image)
          .resizable()
          .scaledToFill()
          .frame(width: geometry.size.width, height: geometry.size.height)
          .clipped()
          .accessibilityLabel("Pet Paws")
      }
    }
    if #available(iOS 17.0, *) {
      image.containerBackground(Color.black, for: .widget)
    } else {
      image.background(Color.black)
    }
  }
}
