import { Module } from "@nestjs/common";
import { AuthGuardModule } from "../auth/auth-guard.module";
import { EventsController } from "./events.controller";
import { EventsService } from "./events.service";

@Module({
  imports: [AuthGuardModule],
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
