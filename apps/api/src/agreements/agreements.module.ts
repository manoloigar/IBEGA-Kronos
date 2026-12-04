import { Module } from "@nestjs/common";
import { AuthGuardModule } from "../auth/auth-guard.module";
import { EventsModule } from "../events/events.module";
import { AgreementsController } from "./agreements.controller";

@Module({
  imports: [AuthGuardModule, EventsModule],
  controllers: [AgreementsController],
})
export class AgreementsModule {}
