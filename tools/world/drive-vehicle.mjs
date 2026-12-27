import assert from "node:assert/strict";
import fs from "node:fs";
import { createPhysics } from "../../src/physics.js";
import {HANDLING,roadSedanConfig} from '../../src/vehicle-handling.js';
export function createCountyDriver(world,vehicleConfig) {
  const config = vehicleConfig||roadSedanConfig(JSON.parse(
    fs.readFileSync("public/assets/uploaded-car-surfaces.json"),
  ).vehicleConfig);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  return async function drive(name, path, targetSpeed = 5, {allowFlight=false,passengerKg=0,trackImpacts=false,onStep}={}) {
    let length = 0;
    path = path
      .filter(
        (p, i, a) =>
          !i || Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z) > 0.03,
      )
      .map((p, i, a) => ({
        ...p,
        s: i ? (length += Math.hypot(p.x - a[i - 1].x, p.z - a[i - 1].z)) : 0,
      }));
    const first = path[0],
      next = path[1],
      yaw = Math.atan2(-(next.x - first.x), -(next.z - first.z)),
      car = await createPhysics(world, first.x, first.z, config, {
        deferRecovery: true,
      });
    const report = {
      name,
      length,
      completed: false,
      maxError: 0,
      recoveries: 0,
      maxSpeed:0,minUp:1,flights:[],maxFlight:0,finalContacts:0,
      trace: [],
    };
    if (trackImpacts) report.strikes = { impacts: 0, scrapeTicks: 0 };
    try {
      if(passengerKg)car.vehicle.setPassengerLoad(passengerKg);
      car.body.setTranslation(
        { x: first.x, y: first.y + 1.2, z: first.z },
        true,
      );
      car.body.setRotation(
        { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
        true,
      );
      // Settle on slopes with the ordinary parking brake held. An unbraked
      // setup can roll behind station zero before the driving check starts.
      for (let i = 0; i < 120; i++) car.step(1 / 60, new Set(["handbrake"]));
      car.collisionStreaming.maxSliceMs = 0;
      car.collisionStreaming.emergencyBuilds = 0;
      let progress = 0,
        lastAdvance = 0,
        farthest = 0,
        index = 1;
      let flight=null;
      for (let step = 0; step < (length / 4) * 60 * 2 + 1200; step++) {
        onStep?.(car,step);
        const p = car.body.translation();
        while (index < path.length - 1 && path[index].s < progress - 10)
          index++;
        let near = null;
        for (
          let i = index;
          i < path.length && path[i - 1].s < progress + 35;
          i++
        ) {
          const a = path[i - 1],
            b = path[i],
            dx = b.x - a.x,
            dz = b.z - a.z,
            t = clamp(
              ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz),
              0,
              1,
            ),
            x = a.x + dx * t,
            z = a.z + dz * t,
            d = Math.hypot(p.x - x, p.z - z);
          if (!near || d < near.d)
            near = {
              d,
              s: a.s + (b.s - a.s) * t,
              y: a.y + (b.y - a.y) * t,
              width: Math.min(a.width, b.width),
            };
        }
        assert(near, `${name} lost path`);
        progress = near.s;
        report.maxError = Math.max(report.maxError, near.d);
        if (trackImpacts) {
          // The event queue expires between one-second trace samples.
          const { impacts, scrape } = car.audioState();
          report.strikes.impacts += impacts.length;
          if (scrape.speed > 0) report.strikes.scrapeTicks++;
        }
        const contacts=car.wheelState().wheels.filter(w=>w.contact).length,qNow=car.body.rotation();
        report.finalContacts=contacts;report.maxSpeed=Math.max(report.maxSpeed,Math.abs(car.speed()));report.minUp=Math.min(report.minUp,1-2*(qNow.x*qNow.x+qNow.z*qNow.z));
        if(contacts===0){flight??={start:step/60,station:progress,duration:0};flight.duration+=1/60;report.maxFlight=Math.max(report.maxFlight,flight.duration);}
        else if(flight){if(flight.duration>=.05)report.flights.push({...flight,landingStation:progress,landingContacts:contacts});flight=null;}
        if (step % 60 === 0)
          report.trace.push({
            step,
            p: { ...p },
            progress,
            error: near.d,
            speed: car.speed(),
            contacts,
            q: { ...car.body.rotation() },
          });
        if (progress > farthest + 0.25) {
          farthest = progress;
          lastAdvance = step;
        }
        assert(
          !car.recovery.pending && car.recovery.count === 0,
          `${name} reset at ${progress}: ${car.recovery.reason}`,
        );
        assert(
          near.d < near.width / 2 - 0.6,
          `${name} left road at ${progress}: ${near.d}`,
        );
        assert(
          p.y - near.y > 0.25 && p.y - near.y < (allowFlight?5:2.2),
          `${name} wrong road height at ${progress}: ${p.y - near.y}`,
        );
        assert(step - lastAdvance < 1000, `${name} stalled at ${progress}`);
        if (progress > length - 4) {
          report.seconds = step / 60;
          report.completed = true;
          break;
        }
        const speed = Math.abs(car.speed()),
          look = 5.5 + speed * 0.4,
          targetS = progress + look;
        let aim = path.find((v) => v.s >= targetS) || path.at(-1),
          a = path[Math.max(0, path.indexOf(aim) - 1)],
          t = clamp((targetS - a.s) / (aim.s - a.s || 1), 0, 1);
        const aimSpeed = aim.approachSpeed ?? Infinity;
        aim = { x: a.x + (aim.x - a.x) * t, z: a.z + (aim.z - a.z) * t };
        const q = car.body.rotation(),
          actual = Math.atan2(
            2 * (q.w * q.y + q.x * q.z),
            1 - 2 * (q.y * q.y + q.x * q.x),
          ),
          desired = Math.atan2(-(aim.x - p.x), -(aim.z - p.z)),
          turn = Math.atan2(
            Math.sin(desired - actual),
            Math.cos(desired - actual),
          ),
          wheelbase = Math.abs(config.wheels[0].z - config.wheels[2].z);
        const steerAngle=Math.min(HANDLING.maxSteer,Math.atan(wheelbase*8.6/Math.max(1,speed*speed)));
        // A test route may specify a slower approach to a bend. Only the
        // test driver's pedal demand changes. The car remains unrestricted.
        const requested = Math.min(targetSpeed, aimSpeed);
        car.step(1 / 60, {
          gas: clamp((requested - speed) * 0.8 + 0.15, 0, 1),
          brake: clamp((speed - requested - 0.2) * 0.4, 0, 1),
          reverse: 0,
          handbrake: 0,
          steering: clamp(
            -Math.atan((2 * wheelbase * Math.sin(turn)) / look) /
              steerAngle,
            -1,
            1,
          ),
        });
      }
      assert(report.completed, `${name} incomplete`);
      assert.equal(
        car.collisionStreaming.emergencyBuilds,
        0,
        "continuous travel must use staged collision updates",
      );
      report.collision = { ...car.collisionStreaming };
    } finally {
      fs.mkdirSync("artifacts/county", { recursive: true });
      fs.writeFileSync(
        "artifacts/county/drive-trace.json",
        JSON.stringify(report),
      );
      car.dispose();
    }
    console.log(JSON.stringify({ ...report, trace: undefined }));
    return report;
  };
}
