import { QueryBuilder } from "objection";

import "@/api/postgres";
import { PostgresBaseModel } from "./postgres_models";
import { NodeType } from "@/types";

export class NodeTypeOJSModel extends PostgresBaseModel implements NodeType {
  static tableName = "node_types";

  id!: number;
  name!: string;
  icon!: string;
  bg_color!: string;
  border_color!: string;
  text_color!: string;
  category!: string;

  static jsonSchema = {
    type: "object",
    required: ["name", "icon"],
    properties: {
      id: { type: "integer" },
      name: { type: "string" },
      icon: { type: "string" },
      bg_color: { type: "string" },
      border_color: { type: "string" },
      text_color: { type: "string" },
      category: { type: ["string", "null"] },
    },
  };

  static modifiers = {
    ordered(builder: QueryBuilder<NodeTypeOJSModel>) {
      builder.orderBy("id", "asc");
    },
  };
}
