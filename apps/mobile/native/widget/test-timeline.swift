import Foundation

@main
struct TestTimeline {
  static func main() throws {
    let data = Data(CommandLine.arguments[1].utf8)
    let plan = try JSONDecoder().decode([LightEntry].self, from: data)
    let schedule = DailyTimeline(plan: plan)
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "Europe/Warsaw")!
    let iso = ISO8601DateFormatter()
    // The second request is beyond the first two-day horizon. The third is a week later.
    for (timestamp, light) in [
      ("2026-03-27T09:00:01Z", "day"),
      ("2026-03-30T21:00:01Z", "night"),
      ("2026-04-06T06:00:01Z", "day"),
    ] {
      let now = iso.date(from: timestamp)!
      let entries = schedule.entries(now: now, calendar: calendar)
      precondition(entries[0].date == now && entries[0].light == light)
      precondition(entries.dropFirst().first != nil)
      precondition(zip(entries, entries.dropFirst()).allSatisfy {
        $0.0.date < $0.1.date && $0.0.light != $0.1.light
      })
      precondition(entries.last!.date < calendar.date(byAdding: .day, value: 2, to: now)!)
    }
    let beforeDST = iso.date(from: "2026-03-28T22:00:00Z")!
    let dst = schedule.entries(now: beforeDST, calendar: calendar)
    precondition(dst[1].date == iso.date(from: "2026-03-29T05:00:00Z"))
    print("T06 Swift: new timelines beyond the first horizon, including DST")
  }
}
