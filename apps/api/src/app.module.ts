import { Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AgreementsModule } from "./agreements/agreements.module";
import { AuthModule } from "./auth/auth.module";
import { DatabaseModule } from "./database/database.module";
import { EventsModule } from "./events/events.module";
import { HealthController } from "./health.controller";
import { JornadaModule } from "./jornada/jornada.module";
import { RulesModule } from "./rules/rules.module";

@Module({
  imports: [
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: "12h" },
    }),
    DatabaseModule,
    EventsModule,
    AuthModule,
    AgreementsModule,
    RulesModule,
    JornadaModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
