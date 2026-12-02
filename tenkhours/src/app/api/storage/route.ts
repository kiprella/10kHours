import { NextRequest, NextResponse } from 'next/server';
import { readData, updateData } from '@/utils/fileStore';

type CollectionName = 'activities' | 'timeLogs' | 'goals' | 'timerState' | 'goalAwards';
type Item = Record<string, unknown>;

function resolveCollection(type: string): CollectionName {
  switch (type) {
    case 'activities':
    case 'timeLogs':
    case 'goals':
    case 'timerState':
    case 'goalAwards':
      return type;
    default:
      throw new Error('Invalid storage type');
  }
}

export async function GET(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('type');
  if (!type) {
    return NextResponse.json({ error: 'Type parameter is required' }, { status: 400 });
  }

  try {
    const collection = resolveCollection(type);
    if (collection === 'timerState') {
      return NextResponse.json(await readData<unknown>(collection, null));
    }
    return NextResponse.json(await readData<Item[]>(collection, []));
  } catch (error) {
    console.error('GET error:', error);
    return NextResponse.json({ error: 'Failed to fetch data' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('type');
  const bulk = request.nextUrl.searchParams.get('bulk');
  if (!type) {
    return NextResponse.json({ error: 'Type parameter is required' }, { status: 400 });
  }

  try {
    const collection = resolveCollection(type);
    const newItem = await request.json();
    if (collection === 'timerState') {
      await updateData<unknown>(collection, null, () => newItem);
      return NextResponse.json(newItem);
    }

    const toAdd: Item[] = bulk === 'true' && Array.isArray(newItem) ? newItem : [newItem];
    await updateData<Item[]>(collection, [], (items) => [...items, ...toAdd]);
    return NextResponse.json(newItem);
  } catch (error) {
    console.error('POST error:', error);
    return NextResponse.json({ error: 'Failed to save data' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('type');
  const id = request.nextUrl.searchParams.get('id');
  if (!type) {
    return NextResponse.json({ error: 'Type parameter is required' }, { status: 400 });
  }

  try {
    const collection = resolveCollection(type);
    const updatedItem = await request.json();
    if (collection === 'timerState') {
      await updateData<unknown>(collection, null, () => updatedItem);
      return NextResponse.json(updatedItem);
    }
    if (!id) {
      return NextResponse.json({ error: 'ID parameter is required' }, { status: 400 });
    }
    if (typeof updatedItem !== 'object' || updatedItem === null) {
      return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }

    const { _id, id: _clientId, ...changes } = updatedItem as Item;
    void _id;
    void _clientId;

    let found = false;
    await updateData<Item[]>(collection, [], (items) =>
      items.map((item) => {
        if (item.id !== id) return item;
        found = true;
        return { ...item, ...changes };
      })
    );

    if (!found) {
      return NextResponse.json({ error: 'Item not found' }, { status: 404 });
    }
    return NextResponse.json(updatedItem);
  } catch (error) {
    console.error('PUT error:', error);
    return NextResponse.json({ error: 'Failed to update data' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const type = request.nextUrl.searchParams.get('type');
  const id = request.nextUrl.searchParams.get('id');
  const goalId = request.nextUrl.searchParams.get('goalId');
  if (!type || (type !== 'timerState' && !id && !goalId)) {
    return NextResponse.json({ error: 'Type parameter is required, and ID or goalId is required for non-timerState types' }, { status: 400 });
  }

  try {
    const collection = resolveCollection(type);
    if (collection === 'timerState') {
      await updateData<unknown>(collection, null, () => null);
      return NextResponse.json({ success: true });
    }

    if (goalId && collection === 'goalAwards') {
      // Delete all awards for a specific goal
      await updateData<Item[]>(collection, [], (items) => items.filter((item) => item.goalId !== goalId));
      return NextResponse.json({ success: true });
    }

    await updateData<Item[]>(collection, [], (items) => items.filter((item) => item.id !== id));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE error:', error);
    return NextResponse.json({ error: 'Failed to delete data' }, { status: 500 });
  }
}
