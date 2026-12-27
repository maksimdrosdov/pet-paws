import Foundation

struct LightEntry: Decodable {
  let minute: Int
  let light: String
}

struct DailyTimeline {
  let plan: [LightEntry]
  var accelerated = false

  func light(at date: Date, calendar: Calendar) -> String {
    if accelerated {
      return Int(floor(date.timeIntervalSince1970 / 900)).isMultiple(of: 2) ? "day" : "night"
    }
    let parts = calendar.dateComponents([.hour, .minute], from: date)
    let minute = (parts.hour ?? 0) * 60 + (parts.minute ?? 0)
    return plan.last(where: { $0.minute <= minute })?.light ?? "day"
  }

  func entries(now: Date, calendar: Calendar) -> [(date: Date, light: String)] {
    let end = calendar.date(byAdding: .day, value: 2, to: now) ?? now
    var previous = light(at: now, calendar: calendar)
    var result = [(date: now, light: previous)]
    var candidate = Date(timeIntervalSince1970: (floor(now.timeIntervalSince1970 / 60) + 1) * 60)
    // Sample actual instants so local clock jumps and repeated hours are handled.
    while candidate < end {
      let light = light(at: candidate, calendar: calendar)
      if light != previous {
        result.append((candidate, light))
        previous = light
      }
      candidate = candidate.addingTimeInterval(60)
    }
    return result
  }
}
