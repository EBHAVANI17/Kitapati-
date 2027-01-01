CREATE TABLE "companion_use" (
	"day" date NOT NULL,
	"player_id" uuid NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "companion_use_day_player_id_pk" PRIMARY KEY("day","player_id")
);
--> statement-breakpoint
ALTER TABLE "companion_use" ADD CONSTRAINT "companion_use_player_id_players_id_fk" FOREIGN KEY ("player_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;