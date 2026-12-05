import { Model, QueryBuilder, ref } from "objection";

import "@/api/postgres";
import { Insight, InsightEvidence, InsightLink, NodeType } from "@/types";
import { CommentModel } from "./comments";
import { EvidenceModel } from "./evidence";
import { NodeTypeOJSModel } from "./node_types";
import { ReactionModel } from "./reactions";
import { PostgresBaseModel } from "./postgres_models";

export class InsightModel extends PostgresBaseModel implements Insight {
  static tableName = "insights";

  id?: number;
  title!: string;
  description!: string;
  is_public!: boolean;
  user_id!: number;
  type?: number;
  created_at?: string;
  updated_at?: string;

  static jsonSchema = {
    type: "object",
    properties: {
      id: { type: "integer" },
      title: { type: "string" },
      description: { type: ["string", "null"] },
      is_public: { type: "boolean" },
      user_id: { type: "integer" },
      type: { type: ["integer", "null"] },
      created_at: { type: ["string", "null"] },
      updated_at: { type: ["string", "null"] },
    },
  };

  nodeType?: NodeType | null;
  parents!: InsightLink[];
  children!: InsightLink[];
  evidence!: InsightEvidence[];

  static modifiers = {
    selectDisplayColumns(builder: QueryBuilder<InsightModel>) {
      builder.select(
        "insights.id",
        "insights.created_at",
        "insights.updated_at",
        "insights.title",
        "insights.type",
      );
    },
    selectId(builder: QueryBuilder<InsightModel>) {
      builder.select("insights.id");
    },
    selectTotalEvidenceCount(builder: QueryBuilder<InsightModel>) {
      const raw = builder.knex().raw;
      builder
        .withRecursive("insightHierarchy", (qb) => {
          qb.select(
            "insights.id",
            InsightModel.relatedQuery<EvidenceModel>("evidence")
              .count("id")
              .as("evidenceCount"),
            raw("1 as depth"),
          )
            .from("insights")
            .where("insights.id", ref("insights.id"));

          qb.unionAll(
            InsightModel.query()
              .select(
                "child_insights.id",
                InsightModel.relatedQuery<EvidenceModel>("evidence")
                  .for("child_insights")
                  .count("id")
                  .as("evidenceCount"),
                raw("ih.depth + 1 as depth"),
              )
              .from("insights as child_insights")
              .join("insight_links as il", "child_insights.id", "il.child_id")
              .join("insightHierarchy as ih", "il.parent_id", "ih.id")
              .where(raw("ih.depth < 5")),
          );
        })
        .select(
          "insights.*",
          raw(
            "COALESCE(SUM(insightHierarchy.evidenceCount), 0) AS totalEvidenceCount",
          ),
        )
        .from("insights")
        .join("insightHierarchy as ih", "insights.id", "ih.id")
        .groupBy("insights.id");
    },
    selectDirectEvidenceCount(builder: QueryBuilder<InsightModel>) {
      builder.select(
        "insights.*",
        InsightModel.relatedQuery<EvidenceModel>("evidence")
          .count("*")
          .as("directEvidenceCount"),
      );
    },
  };

  static get relationMappings() {
    return {
      nodeType: {
        relation: Model.BelongsToOneRelation,
        modelClass: NodeTypeOJSModel,
        join: {
          from: "insights.type",
          to: "node_types.id",
        },
      },
      parents: {
        relation: Model.HasManyRelation,
        modelClass: InsightLinkModel,
        join: {
          from: "insights.id",
          to: "insight_links.child_id",
        },
      },
      children: {
        relation: Model.HasManyRelation,
        modelClass: InsightLinkModel,
        join: {
          from: "insights.id",
          to: "insight_links.parent_id",
        },
      },
      reactions: {
        relation: Model.HasManyRelation,
        modelClass: ReactionModel,
        join: {
          from: "insights.id",
          to: "reactions.insight_id",
        },
      },
      comments: {
        relation: Model.HasManyRelation,
        modelClass: CommentModel,
        join: {
          from: "insights.id",
          to: "comments.insight_id",
        },
      },
      evidence: {
        relation: Model.HasManyRelation,
        modelClass: EvidenceModel,
        join: {
          from: "insights.id",
          to: "evidence.insight_id",
        },
      },
    };
  }

  $beforeInsert() {
    this.created_at = new Date().toISOString();
    this.updated_at = new Date().toISOString();
  }

  $beforeUpdate() {
    this.updated_at = new Date().toISOString();
  }
}

export class InsightLinkModel extends PostgresBaseModel implements InsightLink {
  static tableName = "insight_links";

  id?: number;
  parent_id!: number;
  child_id!: number;
  created_at?: string;

  parentInsight?: Insight;
  childInsight?: Insight;

  static jsonSchema = {
    type: "object",
    required: ["child_id", "parent_id"],
    properties: {
      id: { type: "integer" },
      child_id: { type: "integer" },
      parent_id: { type: "integer" },
    },
  };

  static modifiers = {
    selectDirectChildrenCount(builder: QueryBuilder<InsightLinkModel>) {
      builder.count("*").as("directChildrenCount");
    },
  };

  static get relationMappings() {
    return {
      parentInsight: {
        relation: Model.BelongsToOneRelation,
        modelClass: InsightModel,
        join: {
          from: "insight_links.parent_id",
          to: "insights.id",
        },
      },
      childInsight: {
        relation: Model.BelongsToOneRelation,
        modelClass: InsightModel,
        join: {
          from: "insight_links.child_id",
          to: "insights.id",
        },
      },
    };
  }

  $beforeInsert() {
    this.created_at = new Date().toISOString();
  }
}
