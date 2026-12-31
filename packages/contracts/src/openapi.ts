/**
 * The OpenAPI 3.1 document of apps/api, built from the contracts (#26). The committed copy is
 * openapi.json: run `pnpm openapi` after changing a contract or a route here. A test in apps/api
 * compares the routes with the ones NestJS serves.
 */
import { z } from 'zod';
import {
  createFeedbackSchema,
  decideReviewSchema,
  feedbackSchema,
  healthSchema,
  listFeedbackQuerySchema,
  listReviewsQuerySchema,
  requestReviewSchema,
  reviewBadgeSchema,
  reviewSchema,
} from './index';

type JsonSchema = Record<string, unknown>;
type Method = 'get' | 'post' | 'patch';

interface Parameter {
  name: string;
  in: 'path' | 'query';
  required: boolean;
  schema: unknown;
}
interface Content {
  'application/json': { schema: JsonSchema };
}
interface Operation {
  operationId: string;
  summary: string;
  tags: string[];
  security?: Record<string, string[]>[];
  parameters?: Parameter[];
  requestBody?: { required: true; content: Content };
  responses: Record<string, { description: string; content?: Content }>;
}

const REQUESTS = {
  CreateFeedback: createFeedbackSchema,
  RequestReview: requestReviewSchema,
  DecideReview: decideReviewSchema,
};
const RESPONSES = {
  Feedback: feedbackSchema,
  Review: reviewSchema,
  ReviewBadge: reviewBadgeSchema,
  Health: healthSchema,
};

const ERRORS = {
  400: 'The request does not match its schema',
  401: 'The admin key is missing or wrong',
  404: 'There is nothing with this id',
  409: 'The review round is already decided',
  429: 'Too many requests from this address',
};

interface Route {
  method: Method;
  path: string;
  id: string;
  summary: string;
  tag: string;
  admin?: true;
  query?: z.ZodObject;
  body?: keyof typeof REQUESTS;
  status?: 201;
  returns: keyof typeof RESPONSES;
  list?: true;
  /** Besides 401 on an admin route, which is added for all of them. */
  errors: (keyof typeof ERRORS)[];
}

const ROUTES: Route[] = [
  {
    method: 'get',
    path: '/api/health',
    id: 'getHealth',
    summary: 'Whether the API and its database are up, and which version runs',
    tag: 'health',
    returns: 'Health',
    errors: [],
  },
  {
    method: 'post',
    path: '/api/feedback',
    id: 'createFeedback',
    summary: 'Send anonymous feedback about the content',
    tag: 'feedback',
    body: 'CreateFeedback',
    status: 201,
    returns: 'Feedback',
    errors: [400, 429],
  },
  {
    method: 'get',
    path: '/api/feedback',
    id: 'listFeedback',
    summary: 'List feedback',
    tag: 'feedback',
    admin: true,
    query: listFeedbackQuerySchema,
    returns: 'Feedback',
    list: true,
    errors: [400, 429],
  },
  {
    method: 'patch',
    path: '/api/feedback/{id}/resolve',
    id: 'resolveFeedback',
    summary: 'Mark feedback as resolved',
    tag: 'feedback',
    admin: true,
    returns: 'Feedback',
    errors: [400, 404, 429],
  },
  {
    method: 'get',
    path: '/api/reviews/badge',
    id: 'getReviewBadge',
    summary: 'Whether this exact content was reviewed',
    tag: 'reviews',
    query: requestReviewSchema,
    returns: 'ReviewBadge',
    errors: [400, 429],
  },
  {
    method: 'get',
    path: '/api/reviews',
    id: 'listReviews',
    summary: 'List review rounds',
    tag: 'reviews',
    admin: true,
    query: listReviewsQuerySchema,
    returns: 'Review',
    list: true,
    errors: [400, 429],
  },
  {
    method: 'post',
    path: '/api/reviews',
    id: 'requestReview',
    summary: 'Open a review round, or return the one already open for this content',
    tag: 'reviews',
    admin: true,
    body: 'RequestReview',
    status: 201,
    returns: 'Review',
    errors: [400, 429],
  },
  {
    method: 'post',
    path: '/api/reviews/{id}/decision',
    id: 'decideReview',
    summary: 'Decide a review round',
    tag: 'reviews',
    admin: true,
    body: 'DecideReview',
    returns: 'Review',
    errors: [400, 404, 409, 429],
  },
];

/** A request is described as it is sent, a response as it is received. */
function jsonSchema(schema: z.ZodType, io: 'input' | 'output'): JsonSchema {
  const { $schema: _, ...rest } = z.toJSONSchema(schema, { io });
  return rest;
}

const named = (schemas: Record<string, z.ZodType>, io: 'input' | 'output') =>
  Object.fromEntries(Object.entries(schemas).map(([name, s]) => [name, jsonSchema(s, io)]));

const json = (schema: JsonSchema): Content => ({ 'application/json': { schema } });
const ref = (name: string): JsonSchema => ({ $ref: `#/components/schemas/${name}` });

function parameters({ path, query }: Route): Parameter[] {
  const inPath = [...path.matchAll(/\{(\w+)\}/g)].map(
    ([, name = '']): Parameter => ({
      name,
      in: 'path',
      required: true,
      schema: jsonSchema(z.uuid(), 'input'),
    }),
  );
  const inQuery = Object.entries(query?.shape ?? {}).map(
    ([name, schema]): Parameter => ({
      name,
      in: 'query',
      required: !z.safeParse(schema, undefined).success,
      schema: jsonSchema(schema as z.ZodType, 'input'),
    }),
  );
  return [...inPath, ...inQuery];
}

function operation(route: Route): Operation {
  const { id, summary, tag, admin, body, status = 200, returns, list, errors } = route;
  const params = parameters(route);
  const codes = admin ? [...errors, 401 as const] : errors;
  return {
    operationId: id,
    summary,
    tags: [tag],
    ...(admin && { security: [{ adminKey: [] }] }),
    ...(params.length > 0 && { parameters: params }),
    ...(body && { requestBody: { required: true, content: json(ref(body)) } }),
    responses: {
      [status]: {
        description: 'Success',
        content: json(list ? { type: 'array', items: ref(returns) } : ref(returns)),
      },
      ...Object.fromEntries(codes.map((code) => [code, { description: ERRORS[code] }])),
    },
  };
}

export function openApiDocument() {
  const paths: Record<string, Partial<Record<Method, Operation>>> = {};
  for (const route of ROUTES) {
    paths[route.path] = { ...paths[route.path], [route.method]: operation(route) };
  }
  return {
    openapi: '3.1.0',
    info: {
      title: 'Runner Injury Atlas API',
      version: '0.1.0',
      description:
        'Anonymous by design: no reader accounts, contact details or health data (ADR 0008).',
    },
    paths,
    components: {
      schemas: { ...named(REQUESTS, 'input'), ...named(RESPONSES, 'output') },
      securitySchemes: { adminKey: { type: 'apiKey', in: 'header', name: 'x-admin-key' } },
    },
  };
}
