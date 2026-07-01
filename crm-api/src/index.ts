/**
 * CRM API - Payments Service
 * MongoDB integration for storing and retrieving payments
 */

import { MongoClient } from 'mongodb';

export default {
	async fetch(request, env, ctx): Promise<Response> {
		const url = new URL(request.url);
		const method = request.method;

		// Enable CORS
		const corsHeaders = {
			'Access-Control-Allow-Origin': '*',
			'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
			'Access-Control-Allow-Headers': 'Content-Type, Authorization',
		};

		if (method === 'OPTIONS') {
			return new Response(null, { headers: corsHeaders });
		}

		try {
			switch (url.pathname) {
				case '/api/payments':
					if (method === 'GET') {
						return await getPayments(env, corsHeaders);
					} else if (method === 'POST') {
						return await createPayment(request, env, corsHeaders);
					}
					break;

				case '/api/payments/client':
					if (method === 'GET') {
						const clientId = url.searchParams.get('id');
						return await getClientPayments(clientId, env, corsHeaders);
					}
					break;

				case '/api/payments/summary':
					if (method === 'GET') {
						return await getPaymentsSummary(env, corsHeaders);
					}
					break;

				default:
					return new Response(JSON.stringify({ error: 'Not Found' }), {
						status: 404,
						headers: { ...corsHeaders, 'Content-Type': 'application/json' },
					});
			}
		} catch (error) {
			return new Response(JSON.stringify({ error: error.message }), {
				status: 500,
				headers: { ...corsHeaders, 'Content-Type': 'application/json' },
			});
		}

		return new Response(JSON.stringify({ error: 'Method not allowed' }), {
			status: 405,
			headers: { ...corsHeaders, 'Content-Type': 'application/json' },
		});
	},
} satisfies ExportedHandler<Env>;

async function getMongoClient(env: Env): Promise<MongoClient> {
	const mongoUri = env.MONGO_URI || 'mongodb+srv://client:Jay@1000@clients.kabavf1.mongodb.net/';
	const client = new MongoClient(mongoUri);
	return client;
}

async function getPayments(env: Env, corsHeaders: Record<string, string>): Promise<Response> {
	const client = new MongoClient(env.MONGO_URI || 'mongodb+srv://client:Jay@1000@clients.kabavf1.mongodb.net/');
	try {
		await client.connect();
		const db = client.db('crm');
		const payments = await db.collection('payments').find({}).sort({ createdAt: -1 }).toArray();

		return new Response(JSON.stringify(payments), {
			status: 200,
			headers: { ...corsHeaders, 'Content-Type': 'application/json' },
		});
	} finally {
		await client.close();
	}
}

async function createPayment(request: Request, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
	const client = new MongoClient(env.MONGO_URI || 'mongodb+srv://client:Jay@1000@clients.kabavf1.mongodb.net/');
	try {
		const body = await request.json();
		const { clientId, amount, method, date, notes } = body;

		if (!clientId || !amount) {
			return new Response(JSON.stringify({ error: 'Missing required fields' }), {
				status: 400,
				headers: { ...corsHeaders, 'Content-Type': 'application/json' },
			});
		}

		await client.connect();
		const db = client.db('crm');
		const payment = {
			clientId,
			amount,
			method: method || 'UPI',
			date: date || new Date().toISOString(),
			notes,
			createdAt: new Date(),
		};

		const result = await db.collection('payments').insertOne(payment);

		return new Response(JSON.stringify({ ...payment, _id: result.insertedId }), {
			status: 201,
			headers: { ...corsHeaders, 'Content-Type': 'application/json' },
		});
	} finally {
		await client.close();
	}
}

async function getClientPayments(clientId: string | null, env: Env, corsHeaders: Record<string, string>): Promise<Response> {
	if (!clientId) {
		return new Response(JSON.stringify({ error: 'Missing clientId' }), {
			status: 400,
			headers: { ...corsHeaders, 'Content-Type': 'application/json' },
		});
	}

	const client = new MongoClient(env.MONGO_URI || 'mongodb+srv://client:Jay@1000@clients.kabavf1.mongodb.net/');
	try {
		await client.connect();
		const db = client.db('crm');
		const payments = await db.collection('payments').find({ clientId }).sort({ date: -1 }).toArray();

		return new Response(JSON.stringify(payments), {
			status: 200,
			headers: { ...corsHeaders, 'Content-Type': 'application/json' },
		});
	} finally {
		await client.close();
	}
}

async function getPaymentsSummary(env: Env, corsHeaders: Record<string, string>): Promise<Response> {
	const client = new MongoClient(env.MONGO_URI || 'mongodb+srv://client:Jay@1000@clients.kabavf1.mongodb.net/');
	try {
		await client.connect();
		const db = client.db('crm');
		const payments = await db.collection('payments').find({}).toArray();

		const total = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
		const byMethod = payments.reduce((acc, p) => {
			acc[p.method] = (acc[p.method] || 0) + (p.amount || 0);
			return acc;
		}, {});

		return new Response(JSON.stringify({ total, count: payments.length, byMethod }), {
			status: 200,
			headers: { ...corsHeaders, 'Content-Type': 'application/json' },
		});
	} finally {
		await client.close();
	}
}
